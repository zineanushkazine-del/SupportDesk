import express from "express";
import jwt from "jsonwebtoken";
import request from "supertest";

import { env } from "../env";
import { errorHandler } from "../errorHandler";
import ticketRoutes from "../routes/ticket.routes";
import { findUserById } from "../repositories/auth.repository";

import {
  createSuggestReplyStream,
  getSuggestReplyContext,
  SuggestReplyEmptyContextError,
  SuggestReplyProviderError,
  SuggestReplyTicketNotFoundError,
} from "../ai/suggest-reply.service";

import {
  isGeminiConfigured,
} from "../ai/client";

import {
  recordAIUsage,
} from "../ai/usage-logger";

import {
  suggestCategoryAndPriority,
} from "../ai/categorize-priority.service";

// Mock authentication repository
jest.mock("../repositories/auth.repository", () => ({
  findUserById: jest.fn(),
}));

// Mock Gemini client
jest.mock("../ai/client", () => ({
  getGeminiConfiguration: jest.fn(() => ({
    client: {
      models: {
        generateContentStream: jest.fn(),
      },
    },
    model: "test-gemini-model",
  })),
  isGeminiConfigured: jest.fn(),
  GeminiConfigurationError: class GeminiConfigurationError extends Error {},
}));

// Mock Suggest Reply service
jest.mock("../ai/suggest-reply.service", () => ({
  getSuggestReplyContext: jest.fn(),
  createSuggestReplyStream: jest.fn(),
  SuggestReplyEmptyContextError: class extends Error {},
  SuggestReplyProviderError: class extends Error {},
  SuggestReplyTicketNotFoundError: class extends Error {},
  SUGGEST_REPLY_PROMPT_VERSION: "suggest-reply.v1",
}));

// Mock usage logger
jest.mock("../ai/usage-logger", () => ({
  consoleAIUsageLogger: {
    log: jest.fn(),
  },
  recordAIUsage: jest.fn(),
}));

// Mock categorization service
jest.mock("../ai/categorize-priority.service", () => ({
  suggestCategoryAndPriority: jest.fn(),
  CategorizePriorityOutputError: class extends Error {},
  CategorizePriorityProviderError: class extends Error {},
}));

const mockFindUserById = jest.mocked(findUserById);
const mockGetSuggestReplyContext = jest.mocked(getSuggestReplyContext);
const mockCreateSuggestReplyStream = jest.mocked(createSuggestReplyStream);
const mockIsGeminiConfigured = jest.mocked(isGeminiConfigured);
const mockSuggestCategoryAndPriority = jest.mocked(
  suggestCategoryAndPriority
);
const mockRecordAIUsage = jest.mocked(recordAIUsage);

const app = express();

app.use(express.json());
app.use("/tickets", ticketRoutes);
app.use(errorHandler);

const ticketContext = {
  ticket: {
    id: "ticket-1",
    title: "Unable to sign in",
    description: "The sign-in page rejects my password.",
    status: "open",
    priority: "P2",
  },
  recentComments: [
    {
      content: "I already tried resetting it.",
      createdAt: "2026-11-24T09:05:00.000Z",
    },
  ],
};

function providerStream(events: unknown[]) {
  return {
    async *[Symbol.asyncIterator]() {
      for (const event of events) {
        yield event;
      }
    },
  };
}

function authHeader(userId: string) {
  const token = jwt.sign({ userId }, env.JWT_SECRET);
  return `Bearer ${token}`;
}

describe("POST /tickets/:ticketId/ai/suggest-reply", () => {
  let consoleInfoSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();

    mockIsGeminiConfigured.mockReturnValue(true);

    consoleInfoSpy = jest
      .spyOn(console, "info")
      .mockImplementation(() => {});

    mockFindUserById.mockImplementation((userId) =>
      Promise.resolve({
        id: userId,
        name: "Support user",
        email: `${userId}@example.com`,
        role: userId.startsWith("customer") ? "customer" : "agent",
      }) as never
    );

    mockGetSuggestReplyContext.mockResolvedValue(ticketContext);

    mockCreateSuggestReplyStream.mockResolvedValue(
      providerStream([
        {
          type: "delta",
          text: "Please try signing in again.",
        },
        {
          type: "completed",
          usage: {
            input_tokens: 80,
            output_tokens: 12,
            total_tokens: 92,
          },
        },
      ]) as never
    );

    mockRecordAIUsage.mockResolvedValue({
      inputTokens: 80,
      outputTokens: 12,
      estimatedCostUsd: null,
    } as never);
  });

  afterEach(() => {
    consoleInfoSpy.mockRestore();
  });

  it("streams a reply draft and records Gemini usage", async () => {
    const response = await request(app)
      .post("/tickets/ticket-1/ai/suggest-reply")
      .set("Authorization", authHeader("agent-1"))
      .expect(200)
      .expect("Content-Type", /text\/event-stream/);

    expect(response.text).toContain(
      'event: delta\ndata: {"text":"Please try signing in again."}'
    );

    expect(response.text).toContain("event: complete");

    expect(mockGetSuggestReplyContext).toHaveBeenCalledWith(
      "ticket-1",
      "agent-1",
      "agent"
    );

    expect(mockCreateSuggestReplyStream).toHaveBeenCalledWith(
      ticketContext,
      expect.any(AbortSignal)
    );

    expect(mockRecordAIUsage).toHaveBeenCalled();
  });

  it("returns not found when the ticket is missing", async () => {
    mockGetSuggestReplyContext.mockRejectedValue(
      new SuggestReplyTicketNotFoundError()
    );

    const response = await request(app)
      .post("/tickets/ticket-1/ai/suggest-reply")
      .set("Authorization", authHeader("agent-1"))
      .expect(404);

    expect(response.body.error.message).toBe("Ticket not found");
    expect(mockCreateSuggestReplyStream).not.toHaveBeenCalled();
  });

  it("returns the safe fallback when Gemini is not configured", async () => {
    mockIsGeminiConfigured.mockReturnValue(false);

    const response = await request(app)
      .post("/tickets/ticket-1/ai/suggest-reply")
      .set("Authorization", authHeader("agent-1"))
      .expect(503);

    expect(response.body.error.message).toBe(
      "AI unavailable — reply manually."
    );

    expect(mockGetSuggestReplyContext).not.toHaveBeenCalled();
  });

  it("rejects customer access", async () => {
    const response = await request(app)
      .post("/tickets/ticket-1/ai/suggest-reply")
      .set("Authorization", authHeader("customer-1"))
      .expect(403);

    expect(response.body.error.message).toContain("permission");
    expect(mockCreateSuggestReplyStream).not.toHaveBeenCalled();
  });

  it("returns an empty-context error", async () => {
    mockGetSuggestReplyContext.mockRejectedValue(
      new SuggestReplyEmptyContextError()
    );

    const response = await request(app)
      .post("/tickets/ticket-1/ai/suggest-reply")
      .set("Authorization", authHeader("agent-1"))
      .expect(422);

    expect(response.body.error.message).toContain(
      "not enough ticket information"
    );
  });

  it("handles Gemini provider failures with the safe fallback", async () => {
    mockCreateSuggestReplyStream.mockRejectedValue(
      new SuggestReplyProviderError()
    );

    const response = await request(app)
      .post("/tickets/ticket-1/ai/suggest-reply")
      .set("Authorization", authHeader("agent-1"))
      .expect(502);

    expect(response.body.error.message).toBe(
      "AI unavailable — reply manually."
    );
  });

  it("reports interrupted streams with the safe fallback", async () => {
    mockCreateSuggestReplyStream.mockResolvedValue(
      providerStream([
        {
          type: "delta",
          text: "Partial draft",
        },
        {
          type: "provider_error",
          usage: null,
        },
      ]) as never
    );

    const response = await request(app)
      .post("/tickets/ticket-1/ai/suggest-reply")
      .set("Authorization", authHeader("agent-1"))
      .expect(200);

    expect(response.text).toContain("event: delta");
    expect(response.text).toContain(
      "AI unavailable — reply manually."
    );
    expect(response.text).not.toContain("event: complete");
  });

  it("rate limits AI requests per user", async () => {
    const userId = "agent-rate-limit-test";

    for (let i = 0; i < 10; i++) {
      await request(app)
        .post("/tickets/ticket-1/ai/suggest-reply")
        .set("Authorization", authHeader(userId))
        .expect(200);
    }

    const response = await request(app)
      .post("/tickets/ticket-1/ai/suggest-reply")
      .set("Authorization", authHeader(userId))
      .expect(429);

    expect(response.body.error.message).toContain(
      "Too many AI requests"
    );
  });
});

describe("POST /tickets/ai/categorize-priority", () => {
  beforeEach(() => {
    jest.clearAllMocks();

    mockIsGeminiConfigured.mockReturnValue(true);

    mockFindUserById.mockResolvedValue({
      id: "customer-1",
      name: "Customer",
      email: "customer@example.com",
      role: "customer",
    } as never);

    mockSuggestCategoryAndPriority.mockResolvedValue({
      category: "Billing",
      categoryOptions: ["Billing"],
      priority: "P2",
      rationale: "The issue concerns a failed payment.",
    });
  });

  it("returns category and priority suggestions", async () => {
    const response = await request(app)
      .post("/tickets/ai/categorize-priority")
      .set("Authorization", authHeader("customer-1"))
      .send({
        title: "Payment failed",
        description: "My latest payment was declined.",
      })
      .expect(200);

    expect(response.body).toMatchObject({
      data: {
        category: "Billing",
        categoryOptions: ["Billing"],
        priority: "P2",
      },
      error: null,
      meta: null,
    });

    expect(mockSuggestCategoryAndPriority).toHaveBeenCalledWith({
      title: "Payment failed",
      description: "My latest payment was declined.",
    });
  });

  it("rejects invalid input and requires authentication", async () => {
    const invalidRequest = await request(app)
      .post("/tickets/ai/categorize-priority")
      .set("Authorization", authHeader("customer-1"))
      .send({
        title: " ",
        description: "Details",
      })
      .expect(400);

    expect(invalidRequest.body.error.message).toContain(
      "valid ticket title"
    );

    expect(mockSuggestCategoryAndPriority).not.toHaveBeenCalled();

    await request(app)
      .post("/tickets/ai/categorize-priority")
      .send({
        title: "Title",
        description: "Details",
      })
      .expect(401);
  });

  it("returns the safe fallback when Gemini is not configured", async () => {
    mockIsGeminiConfigured.mockReturnValue(false);

    const response = await request(app)
      .post("/tickets/ai/categorize-priority")
      .set("Authorization", authHeader("customer-1"))
      .send({
        title: "Payment failed",
        description: "My latest payment was declined.",
      })
      .expect(503);

    expect(response.body.error.message).toBe(
      "AI unavailable — reply manually."
    );

    expect(mockSuggestCategoryAndPriority).not.toHaveBeenCalled();
  });
});