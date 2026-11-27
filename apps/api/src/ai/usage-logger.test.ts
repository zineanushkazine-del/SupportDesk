import { recordAIUsage } from "./usage-logger";

describe("recordAIUsage", () => {
  it("records provider token usage and the supplied estimate", async () => {
    const logger = { log: jest.fn().mockResolvedValue(undefined) };
    const timestamp = new Date("2026-11-24T10:00:00.000Z");
   
const expected = {
  model: "gemini-3.5-flash-lite",
  promptVersion: "suggest-reply.v1",
  inputTokens: 120,
  outputTokens: 35,
  thinkingTokens: 0,
  totalTokens: 155,
  estimatedCostUsd: 0.0001235,
  pricingTier: "standard-paid-tier",
  timestamp,
};
    await expect(
      recordAIUsage(logger, {
        model: expected.model,
        promptVersion: expected.promptVersion,
        providerUsage: {
          promptTokenCount: 120,
candidatesTokenCount: 35,
totalTokenCount: 155,
        },
        timestamp,
      })
    ).resolves.toEqual(expected);
    expect(logger.log).toHaveBeenCalledWith(expected);
  });

  it("records null usage and cost instead of inventing values", async () => {
    const logger = { log: jest.fn().mockResolvedValue(undefined) };
    const timestamp = new Date("2026-11-24T10:00:00.000Z");

    await recordAIUsage(logger, {
      model: "test-model",
      promptVersion: "categorize-priority.v1",
      
      timestamp,
    });

  expect(logger.log).toHaveBeenCalledWith({
  model: "test-model",
  promptVersion: "categorize-priority.v1",
  inputTokens: null,
  outputTokens: null,
  thinkingTokens: null,
  totalTokens: null,
  estimatedCostUsd: null,
  pricingTier: null,
  timestamp,
});
  });
});
