import "dotenv/config";
import { randomBytes } from "node:crypto";
import bcrypt from "bcrypt";
import { Prisma, UserRole } from "@prisma/client";
import prisma from "../prisma";

const AGENT_NAME = "Support Agent";
const AGENT_EMAIL = "agent.testuser@example.com";
const BCRYPT_ROUNDS = 12;

async function main() {
  if (!process.env.DATABASE_URL) {
    console.error("DATABASE_URL must be set.");
    process.exitCode = 1;
    return;
  }

  const existingUser = await prisma.user.findUnique({
    where: { email: AGENT_EMAIL },
    select: { id: true, name: true, email: true, role: true },
  });

  if (existingUser) {
    if (existingUser.role !== UserRole.agent) {
      console.error(
        `No changes made: ${AGENT_EMAIL} already belongs to a ${existingUser.role} account.`
      );
      process.exitCode = 1;
      return;
    }

    console.log(
      `Agent account already exists: ${existingUser.name} <${existingUser.email}> (id: ${existingUser.id}). No changes made; no password was generated.`
    );
    return;
  }

  const password = randomBytes(32).toString("base64url");
  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

  let createdUser;
  try {
    createdUser = await prisma.user.create({
      data: {
        name: AGENT_NAME,
        email: AGENT_EMAIL,
        passwordHash,
        role: UserRole.agent,
      },
      select: { id: true, name: true, email: true, role: true },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      const concurrentUser = await prisma.user.findUnique({
        where: { email: AGENT_EMAIL },
        select: { id: true, name: true, email: true, role: true },
      });

      if (concurrentUser?.role === UserRole.agent) {
        console.log(
          `Agent account already exists: ${concurrentUser.name} <${concurrentUser.email}> (id: ${concurrentUser.id}). No changes made; no password was generated.`
        );
        return;
      }

      if (concurrentUser) {
        console.error(
          `No changes made: ${AGENT_EMAIL} already belongs to a ${concurrentUser.role} account.`
        );
        process.exitCode = 1;
        return;
      }
    }

    throw error;
  }

  console.log(
    `Created ${createdUser.role} account: ${createdUser.name} <${createdUser.email}> (id: ${createdUser.id}).`
  );
  console.log(`Temporary password (shown once): ${password}`);
}

void main()
  .catch((error: unknown) => {
    const errorType = error instanceof Error ? error.name : "UnknownError";
    console.error(`Agent account creation failed (${errorType}).`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
