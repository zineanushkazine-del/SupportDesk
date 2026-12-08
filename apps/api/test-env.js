const dotenv = require("dotenv");
const path = require("node:path");

dotenv.config({ path: path.resolve(__dirname, "../../.env") });

if (!process.env.TEST_DATABASE_URL?.trim() && process.env.DATABASE_URL?.trim()) {
  const testDatabaseUrl = new URL(process.env.DATABASE_URL);

  if (
    testDatabaseUrl.protocol !== "postgres:" &&
    testDatabaseUrl.protocol !== "postgresql:"
  ) {
    throw new Error("DATABASE_URL must use PostgreSQL to configure integration tests");
  }

  testDatabaseUrl.pathname = "/supportdesk_test";
  process.env.TEST_DATABASE_URL = testDatabaseUrl.toString();
}
