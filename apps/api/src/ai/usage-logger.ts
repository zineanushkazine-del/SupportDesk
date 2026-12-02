export const GEMINI_STANDARD_PAID_TIER_PRICING_USD_PER_MILLION = {
  "gemini-3.5-flash-lite": {
    input: 0.3,
    output: 2.5,
  },
} as const;

export interface ProviderTokenUsage {
  promptTokenCount?: number;
  candidatesTokenCount?: number;
  totalTokenCount?: number;
  thoughtsTokenCount?: number;
  toolUsePromptTokenCount?: number;
}

export interface AIUsageRecord {
  model: string;
  promptVersion: string;
  inputTokens: number | null;
  outputTokens: number | null;
  thinkingTokens: number | null;
  totalTokens: number | null;
  estimatedCostUsd: number | null;
  pricingTier: "standard-paid-tier" | null;
  timestamp: Date;
}

export interface AIUsageLogger {
  log(record: AIUsageRecord): Promise<void>;
}

export const consoleAIUsageLogger: AIUsageLogger = {
  async log(record) {
    console.info(
      JSON.stringify({
        event: "supportdesk.ai.usage",
        model: record.model,
        promptVersion: record.promptVersion,
        inputTokens: record.inputTokens,
        outputTokens: record.outputTokens,
        thinkingTokens: record.thinkingTokens,
        totalTokens: record.totalTokens,
        estimatedCostUsd: record.estimatedCostUsd,
        pricingTier: record.pricingTier,
        timestamp: record.timestamp.toISOString(),
      })
    );
  },
};

export interface RecordAIUsageInput {
  model: string;
  promptVersion: string;
  providerUsage?: ProviderTokenUsage | null;
  timestamp?: Date;
}

function normalizeTokenCount(value: number | undefined): number | null {
  if (value === undefined) {
    return null;
  }

  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError("Provider token usage must be a non-negative integer.");
  }

  return value;
}

export async function recordAIUsage(
  logger: AIUsageLogger,
  input: RecordAIUsageInput
): Promise<AIUsageRecord> {
  const inputTokens = normalizeTokenCount(
    input.providerUsage?.promptTokenCount
  );
  const outputTokens = normalizeTokenCount(
    input.providerUsage?.candidatesTokenCount
  );
  const totalTokens = normalizeTokenCount(input.providerUsage?.totalTokenCount);
  const thinkingTokens = getThinkingTokenCount(
    input.providerUsage,
    inputTokens,
    outputTokens,
    totalTokens
  );
  const pricing = GEMINI_STANDARD_PAID_TIER_PRICING_USD_PER_MILLION[
    input.model as keyof typeof GEMINI_STANDARD_PAID_TIER_PRICING_USD_PER_MILLION
  ];
  const hasCompleteUsage =
    inputTokens !== null &&
    outputTokens !== null &&
    thinkingTokens !== null;
  const estimatedCostUsd =
    pricing && hasCompleteUsage
      ? (inputTokens * pricing.input +
          (outputTokens + thinkingTokens) * pricing.output) /
        1_000_000
      : null;

  const timestamp = input.timestamp ?? new Date();
  if (Number.isNaN(timestamp.getTime())) {
    throw new RangeError("Usage timestamp must be a valid date.");
  }

  const record: AIUsageRecord = {
    model: input.model,
    promptVersion: input.promptVersion,
    inputTokens,
    outputTokens,
    thinkingTokens,
    totalTokens,
    estimatedCostUsd,
    pricingTier: estimatedCostUsd === null ? null : "standard-paid-tier",
    timestamp,
  };

  await logger.log(record);
  return record;
}

function getThinkingTokenCount(
  usage: ProviderTokenUsage | null | undefined,
  inputTokens: number | null,
  outputTokens: number | null,
  totalTokens: number | null
): number | null {
  const providedThoughtTokens = usage?.thoughtsTokenCount;
  if (providedThoughtTokens !== undefined) {
    return normalizeTokenCount(providedThoughtTokens);
  }

  if (
    inputTokens === null ||
    outputTokens === null ||
    totalTokens === null
  ) {
    return null;
  }

  const toolUsePromptTokens = normalizeTokenCount(
    usage?.toolUsePromptTokenCount
  );
  const derivedThoughtTokens =
    totalTokens - inputTokens - outputTokens - (toolUsePromptTokens ?? 0);

  return derivedThoughtTokens >= 0 ? derivedThoughtTokens : null;
}
