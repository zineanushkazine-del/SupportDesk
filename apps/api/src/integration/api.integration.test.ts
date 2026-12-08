import { randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import type { PrismaClient } from "@prisma/client";
import type { Express } from "express";
import request from "supertest";

const originalDatabaseUrl = process.env.DATABASE_URL;
const testUserIds: string[] = [];

let app: Express;
let prisma: PrismaClient;

const databaseTarget = (connectionString: string): string => {
  let url: URL;

  try {
    url = new URL(connectionString);
  } catch {
    throw new Error("TEST_DATABASE_URL must be a valid PostgreSQL connection URL");
  }

  if (url.protocol !== "postgres:" && url.protocol !== "postgresql:") {
    throw new Error("TEST_DATABASE_URL must use PostgreSQL");
  }

  const databaseName = decodeURIComponent(url.pathname.replace(/^\/+/, ""));

  if (!databaseName) {
    throw new Error("TEST_DATABASE_URL must specify a database name");
  }

  return `${url.hostname.toLowerCase()}:${url.port || "5432"}/${databaseName}`;
};

const assertTestDatabaseIsIsolated = (): string => {
  const testDatabaseUrl = process.env.TEST_DATABASE_URL?.trim();

  if (!testDatabaseUrl) {
    throw new Error("TEST_DATABASE_URL is required to run API integration tests");
  }

  const testTarget = databaseTarget(testDatabaseUrl);
  const testDatabaseName = testTarget.slice(testTarget.lastIndexOf("/") + 1);

  if (testDatabaseName !== "supportdesk_test") {
    throw new Error(
      "Integration tests may only use the dedicated supportdesk_test database"
    );
  }

  const workspaceRoot = path.resolve(__dirname, "../../../..");
  const envFilePath = path.join(workspaceRoot, ".env");
  const dotenvValues = existsSync(envFilePath)
    ? dotenv.parse(readFileSync(envFilePath))
    : {};
  const developmentUrls = [
    originalDatabaseUrl,
    dotenvValues.DATABASE_URL,
  ].filter((value): value is string => Boolean(value?.trim()));

  for (const developmentUrl of developmentUrls) {
    if (databaseTarget(developmentUrl) === testTarget) {
      throw new Error(
        "TEST_DATABASE_URL points to the configured development database"
      );
    }
  }

  return testDatabaseUrl;
};

const registerCustomer = async (): Promise<{
  id: string;
  token: string;
  email: string;
  password: string;
}> => {
  const email = `integration-${randomUUID()}@example.test`;
  const password = "Integration-test-password-123!";
  const registration = await request(app)
    .post("/auth/register")
    .send({ name: "Integration Customer", email, password });

  expect(registration.status).toBe(201);
  expect(registration.body).toMatchObject({
    data: { email },
    error: null,
    meta: null,
  });

  const userId = registration.body.data.id as string;
  testUserIds.push(userId);

  const login = await request(app)
    .post("/auth/login")
    .send({ email, password });

  expect(login.status).toBe(200);
  expect(login.body).toMatchObject({
    data: {
      user: { id: userId },
      token: expect.any(String),
    },
    error: null,
    meta: null,
  });

  return {
    id: userId,
    token: login.body.data.token as string,
    email,
    password,
  };
};

const registerAdmin = async (): Promise<{
  id: string;
  token: string;
}> => {
  const admin = await registerCustomer();
  await prisma.user.update({
    where: { id: admin.id },
    data: { role: "admin" },
  });
  return admin;
};

beforeAll(async () => {
  const testDatabaseUrl = assertTestDatabaseIsIsolated();
  process.env.DATABASE_URL = testDatabaseUrl;

  if (!process.env.JWT_SECRET) {
    process.env.JWT_SECRET = "supportdesk-integration-test-secret-32chars";
  }

  const [appModule, prismaModule] = await Promise.all([
    import("../app"),
    import("../prisma"),
  ]);
  app = appModule.default;
  prisma = prismaModule.default;

  await prisma.$connect();
}, 30_000);

afterAll(async () => {
  try {
    if (prisma && testUserIds.length > 0) {
      await prisma.comment.deleteMany({
        where: { authorId: { in: testUserIds } },
      });
      await prisma.auditLog.deleteMany({
        where: { userId: { in: testUserIds } },
      });
      await prisma.ticket.deleteMany({
        where: { customerId: { in: testUserIds } },
      });
      await prisma.user.deleteMany({
        where: { id: { in: testUserIds } },
      });
    }
  } finally {
    if (prisma) {
      await prisma.$disconnect();
    }

    if (originalDatabaseUrl === undefined) {
      delete process.env.DATABASE_URL;
    } else {
      process.env.DATABASE_URL = originalDatabaseUrl;
    }
  }
});

describe("SupportDesk API integration", () => {
  it("returns the health response envelope", async () => {
    const response = await request(app).get("/health");

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      data: { status: "OK" },
      error: null,
      meta: null,
    });
  });

  it("registers and authenticates a customer", async () => {
    const customer = await registerCustomer();

    expect(customer.id).toEqual(expect.any(String));
    expect(customer.token).toEqual(expect.any(String));
  });

  it("requires authentication for ticket endpoints", async () => {
    const response = await request(app).get("/tickets");
    const ticketResponse = await request(app).get("/tickets/ticket-id");

    expect(response.status).toBe(401);
    expect(response.body).toMatchObject({
      data: null,
      error: { message: expect.any(String) },
      meta: null,
    });
    expect(ticketResponse.status).toBe(401);
  });

  it("restricts user management APIs to admins and returns only safe user fields", async () => {
    const admin = await registerAdmin();
    const customer = await registerCustomer();

    const deniedList = await request(app)
      .get("/users")
      .set("Authorization", `Bearer ${customer.token}`);
    const deniedUpdate = await request(app)
      .patch(`/users/${customer.id}`)
      .set("Authorization", `Bearer ${customer.token}`)
      .send({ name: "Unauthorized Change" });

    expect(deniedList.status).toBe(403);
    expect(deniedUpdate.status).toBe(403);

    const list = await request(app)
      .get("/users?search=Integration%20Customer&limit=100")
      .set("Authorization", `Bearer ${admin.token}`);

    expect(list.status).toBe(200);
    expect(list.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: customer.id,
          name: "Integration Customer",
          email: expect.stringContaining("@example.test"),
          role: "customer",
          createdAt: expect.any(String),
        }),
      ])
    );
    for (const user of list.body.data) {
      expect(user).not.toHaveProperty("passwordHash");
      expect(user).not.toHaveProperty("password");
    }

    const update = await request(app)
      .patch(`/users/${customer.id}`)
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ name: "Updated Integration User", role: "agent" });

    expect(update.status).toBe(200);
    expect(update.body.data).toMatchObject({
      id: customer.id,
      name: "Updated Integration User",
      email: expect.stringContaining("@example.test"),
      role: "agent",
    });
    expect(update.body.data).not.toHaveProperty("passwordHash");

    const demotedToken = await request(app)
      .get("/users")
      .set("Authorization", `Bearer ${customer.token}`);
    expect(demotedToken.status).toBe(403);
  });

  it("creates a ticket for the authenticated customer", async () => {
    const customer = await registerCustomer();
    const response = await request(app)
      .post("/tickets")
      .set("Authorization", `Bearer ${customer.token}`)
      .send({
        title: "Integration test ticket",
        description: "Created through the API integration test.",
      });

    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      data: {
        title: "Integration test ticket",
        description: "Created through the API integration test.",
        customerId: customer.id,
      },
      error: null,
      meta: null,
    });
  });

  it("lists only the authenticated customer's tickets", async () => {
    const [customer, otherCustomer] = await Promise.all([
      registerCustomer(),
      registerCustomer(),
    ]);

    const ownTicket = await request(app)
      .post("/tickets")
      .set("Authorization", `Bearer ${customer.token}`)
      .send({
        title: "Owned integration ticket",
        description: "Visible to its customer.",
      });
    const otherTicket = await request(app)
      .post("/tickets")
      .set("Authorization", `Bearer ${otherCustomer.token}`)
      .send({
        title: "Other integration ticket",
        description: "Not visible to the first customer.",
      });

    expect(ownTicket.status).toBe(201);
    expect(otherTicket.status).toBe(201);

    const response = await request(app)
      .get("/tickets")
      .set("Authorization", `Bearer ${customer.token}`);

    expect(response.status).toBe(200);
    expect(response.body.error).toBeNull();
    expect(response.body.meta.total).toBe(1);
    expect(response.body.data.map((ticket: { id: string }) => ticket.id)).toEqual([
      ownTicket.body.data.id,
    ]);
  });

  it("paginates the authenticated customer's tickets", async () => {
    const customer = await registerCustomer();
    const search = `Pagination integration ${randomUUID()}`;
    const createdTickets = await Promise.all(
      [1, 2, 3].map((ticketNumber) =>
        request(app)
          .post("/tickets")
          .set("Authorization", `Bearer ${customer.token}`)
          .send({
            title: `${search} ${ticketNumber}`,
            description: "Created to verify ticket pagination.",
          })
      )
    );

    expect(createdTickets.map((response) => response.status)).toEqual([
      201, 201, 201,
    ]);

    const encodedSearch = encodeURIComponent(search);
    const [firstPage, secondPage] = await Promise.all([
      request(app)
        .get(`/tickets?search=${encodedSearch}&page=1&limit=2`)
        .set("Authorization", `Bearer ${customer.token}`),
      request(app)
        .get(`/tickets?search=${encodedSearch}&page=2&limit=2`)
        .set("Authorization", `Bearer ${customer.token}`),
    ]);

    expect(firstPage.status).toBe(200);
    expect(secondPage.status).toBe(200);
    expect(firstPage.body.meta.total).toBe(3);
    expect(secondPage.body.meta.total).toBe(3);
    expect(firstPage.body.data).toHaveLength(2);
    expect(secondPage.body.data).toHaveLength(1);

    const returnedIds = [
      ...firstPage.body.data.map((ticket: { id: string }) => ticket.id),
      ...secondPage.body.data.map((ticket: { id: string }) => ticket.id),
    ];
    const createdIds = createdTickets.map(
      (response) => response.body.data.id as string
    );

    expect(new Set(returnedIds).size).toBe(3);
    expect(returnedIds.sort()).toEqual(createdIds.sort());
  });

  it("returns ticket details only to the owning customer", async () => {
    const [customer, otherCustomer] = await Promise.all([
      registerCustomer(),
      registerCustomer(),
    ]);

    const [ownTicket, otherTicket] = await Promise.all([
      request(app)
        .post("/tickets")
        .set("Authorization", `Bearer ${customer.token}`)
        .send({
          title: "Ticket details integration test",
          description: "Full details should be available to its customer.",
          priority: "P2",
        }),
      request(app)
        .post("/tickets")
        .set("Authorization", `Bearer ${otherCustomer.token}`)
        .send({
          title: "Private ticket integration test",
          description: "This ticket belongs to another customer.",
        }),
    ]);

    expect(ownTicket.status).toBe(201);
    expect(otherTicket.status).toBe(201);

    const agent = await prisma.user.create({
      data: {
        name: "Integration Support Agent",
        email: `integration-agent-${randomUUID()}@example.test`,
        passwordHash: "integration-test-only",
        role: "agent",
      },
    });
    testUserIds.push(agent.id);

    await prisma.ticket.update({
      where: { id: ownTicket.body.data.id as string },
      data: { assigneeId: agent.id },
    });

    const ownResponse = await request(app)
      .get(`/tickets/${ownTicket.body.data.id}`)
      .set("Authorization", `Bearer ${customer.token}`);

    expect(ownResponse.status).toBe(200);
    expect(ownResponse.body).toMatchObject({
      data: {
        id: ownTicket.body.data.id,
        title: "Ticket details integration test",
        description: "Full details should be available to its customer.",
        status: "open",
        priority: "P2",
        customerId: customer.id,
        assigneeId: agent.id,
        assignee: {
          id: agent.id,
          name: "Integration Support Agent",
          role: "agent",
        },
        customer: {
          id: customer.id,
          name: "Integration Customer",
          email: expect.stringContaining("@example.test"),
          role: "customer",
        },
        tags: [],
      },
      error: null,
      meta: null,
    });
    expect(ownResponse.body.data.createdAt).toEqual(expect.any(String));
    expect(ownResponse.body.data.updatedAt).toEqual(expect.any(String));

    const otherResponse = await request(app)
      .get(`/tickets/${otherTicket.body.data.id}`)
      .set("Authorization", `Bearer ${customer.token}`);

    expect(otherResponse.status).toBe(404);
    expect(otherResponse.body).toMatchObject({
      data: null,
      error: { message: "Ticket not found" },
      meta: null,
    });
  });

  it("lets admins update tickets and assign only support agents", async () => {
    const [admin, customer, agent] = await Promise.all([
      registerAdmin(),
      registerCustomer(),
      registerCustomer(),
    ]);
    await prisma.user.update({
      where: { id: agent.id },
      data: { role: "agent" },
    });
    const agentLogin = await request(app)
      .post("/auth/login")
      .send({ email: agent.email, password: agent.password });
    expect(agentLogin.status).toBe(200);
    expect(agentLogin.body.data.user.role).toBe("agent");
    const agentToken = agentLogin.body.data.token as string;

    const ticket = await request(app)
      .post("/tickets")
      .set("Authorization", `Bearer ${customer.token}`)
      .send({
        title: `Admin managed ticket ${randomUUID()}`,
        description: "An admin should be able to update this ticket.",
      });

    expect(ticket.status).toBe(201);

    const list = await request(app)
      .get(`/tickets?search=${encodeURIComponent(ticket.body.data.title)}`)
      .set("Authorization", `Bearer ${admin.token}`);
    expect(list.status).toBe(200);
    expect(list.body.meta.total).toBe(1);
    expect(list.body.data[0].id).toBe(ticket.body.data.id);

    const update = await request(app)
      .patch(`/tickets/${ticket.body.data.id}`)
      .set("Authorization", `Bearer ${admin.token}`)
      .send({
        status: "in_progress",
        priority: "P1",
        assigneeId: agent.id,
      });

    expect(update.status).toBe(200);
    expect(update.body.data).toMatchObject({
      id: ticket.body.data.id,
      status: "in_progress",
      priority: "P1",
      assigneeId: agent.id,
    });

    const assignedTickets = await request(app)
      .get(`/tickets?assigneeId=${encodeURIComponent(agent.id)}`)
      .set("Authorization", `Bearer ${agentToken}`);
    expect(assignedTickets.status).toBe(200);
    expect(assignedTickets.body.data.map((item: { id: string }) => item.id)).toContain(
      ticket.body.data.id
    );

    const agentUpdate = await request(app)
      .patch(`/tickets/${ticket.body.data.id}`)
      .set("Authorization", `Bearer ${agentToken}`)
      .send({ status: "resolved", priority: "P4" });
    expect(agentUpdate.status).toBe(200);
    expect(agentUpdate.body.data).toMatchObject({
      status: "resolved",
      priority: "P4",
    });

    const agentComment = await request(app)
      .post(`/tickets/${ticket.body.data.id}/comments`)
      .set("Authorization", `Bearer ${agentToken}`)
      .send({ content: "Agent integration reply." });
    expect(agentComment.status).toBe(201);
    expect(agentComment.body.data).toMatchObject({
      content: "Agent integration reply.",
      authorId: agent.id,
    });

    const agentAssignment = await request(app)
      .patch(`/tickets/${ticket.body.data.id}`)
      .set("Authorization", `Bearer ${agentToken}`)
      .send({ assigneeId: null });
    expect(agentAssignment.status).toBe(403);

    const invalidAssignee = await request(app)
      .patch(`/tickets/${ticket.body.data.id}`)
      .set("Authorization", `Bearer ${admin.token}`)
      .send({ assigneeId: customer.id });
    expect(invalidAssignee.status).toBe(400);
  });

  it("does not allow customers to update tickets", async () => {
    const customer = await registerCustomer();
    const ticket = await request(app)
      .post("/tickets")
      .set("Authorization", `Bearer ${customer.token}`)
      .send({
        title: "Customer-owned ticket",
        description: "Customers cannot update tickets.",
      });

    expect(ticket.status).toBe(201);

    const response = await request(app)
      .patch(`/tickets/${ticket.body.data.id}`)
      .set("Authorization", `Bearer ${customer.token}`)
      .send({ title: "Changed title" });

    expect(response.status).toBe(403);
    expect(response.body).toMatchObject({
      data: null,
      error: { message: expect.any(String) },
      meta: null,
    });
  });
});
