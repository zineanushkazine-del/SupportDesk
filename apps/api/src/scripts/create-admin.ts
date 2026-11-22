import "dotenv/config";
import bcrypt from "bcrypt";
import { UserRole } from "@prisma/client";
import prisma from "../prisma";

const ADMIN_NAME = "Admin Test User";
const ADMIN_EMAIL = "admin.testuser@example.com";
const BCRYPT_ROUNDS = 12;

async function main() {
  try {
    const password = process.env.ADMIN_TEST_PASSWORD;

    if (!password?.trim()) {
      console.error("ADMIN_TEST_PASSWORD must be set to a non-empty password.");
      process.exitCode = 1;
      return;
    }

    if (!process.env.DATABASE_URL) {
      console.error("DATABASE_URL must be set.");
      process.exitCode = 1;
      return;
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    await prisma.user.upsert({
      where: { email: ADMIN_EMAIL },
      create: {
        name: ADMIN_NAME,
        email: ADMIN_EMAIL,
        passwordHash,
        role: UserRole.admin,
      },
      update: {
        name: ADMIN_NAME,
        passwordHash,
        role: UserRole.admin,
      },
      select: { id: true },
    });

    console.log("Admin account created or updated successfully.");
  } catch (error) {
    const errorType = error instanceof Error ? error.name : "UnknownError";
    console.error(`Admin account creation failed (${errorType}).`);
    process.exitCode = 1;
  } finally {
    try {
      await prisma.$disconnect();
    } catch {
      console.error("Could not disconnect from the database cleanly.");
      process.exitCode = 1;
    }
  }
}

void main();
