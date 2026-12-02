import { envSchema } from "./env";

const validEnvironment = {
  DATABASE_URL: "postgresql://user:password@localhost:5432/supportdesk_test",
  JWT_SECRET: "test-secret-with-more-than-thirty-two-characters",
};

describe("environment validation", () => {
  it("accepts the required backend configuration without OpenAI settings", () => {
    expect(envSchema.parse(validEnvironment)).toEqual(validEnvironment);
  });

  it("treats blank optional OpenAI settings as unconfigured", () => {
    expect(
      envSchema.parse({
        ...validEnvironment,
        OPENAI_API_KEY: "  ",
        OPENAI_MODEL: "",
      })
    ).toEqual(validEnvironment);
  });

  it("accepts optional Gemini configuration settings", () => {
    expect(
      envSchema.parse({
        ...validEnvironment,
        GEMINI_API_KEY: "test-gemini-key",
        GEMINI_MODEL: "gemini-3.5-flash-lite",
      })
    ).toEqual({
      ...validEnvironment,
      GEMINI_API_KEY: "test-gemini-key",
      GEMINI_MODEL: "gemini-3.5-flash-lite",
    });
  });

  it("preserves database and JWT validation", () => {
    expect(
      envSchema.safeParse({ ...validEnvironment, DATABASE_URL: "" }).success
    ).toBe(false);
    expect(
      envSchema.safeParse({ ...validEnvironment, JWT_SECRET: "short" }).success
    ).toBe(false);
  });
});
