import { readFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";

import { getTicketCategoryOptions } from "../repositories/ticket.repository";
import { getGeminiConfiguration } from "./client";
import {
  consoleAIUsageLogger,
  recordAIUsage,
} from "./usage-logger";

export const CATEGORIZE_PRIORITY_PROMPT_VERSION =
  "categorize-priority.v1";

export const CATEGORIZE_TITLE_MAX_LENGTH = 200;
export const CATEGORIZE_DESCRIPTION_MAX_LENGTH = 5_000;
export const CATEGORIZE_TIMEOUT_MS = 30_000;

const categorizePriorityInstructions = readFileSync(
  path.join(
    __dirname,
    "prompts",
    "categorize-priority.v1.md"
  ),
  "utf8"
).trim();

const priorityOptions = ["P1", "P2", "P3", "P4"] as const;

export function maskPersonalInformation(value: string): string {
  let masked = value;

  masked = masked.replace(
    /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    "[REDACTED_EMAIL]"
  );

  masked = masked.replace(
    /\b[A-Z]{5}[0-9]{4}[A-Z]\b/gi,
    "[REDACTED_PAN]"
  );

  masked = masked.replace(
    /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    "[REDACTED_AADHAAR]"
  );

  masked = masked.replace(
    /(?<!\w)(?:\+?91[\s-]?)?[6-9]\d{9}(?!\w)/g,
    "[REDACTED_PHONE]"
  );

  masked = masked.replace(
    /\b(?:\d[ -]?){13,19}\b/g,
    "[REDACTED_CARD]"
  );

  return masked;
}

const categorizationSchema = (categoryOptions: string[]) =>
  z
    .object({
      category: z
        .string()
        .nullable()
        .refine(
          (category) =>
            category === null ||
            categoryOptions.includes(category),
          "Category must match an available category."
        ),
      priority: z.enum(priorityOptions),
      rationale: z.string().trim().min(1).max(500),
    })
    .strict();

export class CategorizePriorityProviderError extends Error {
  constructor() {
    super("Ticket categorization failed");
    this.name = "CategorizePriorityProviderError";
  }
}

export class CategorizePriorityOutputError extends Error {
  constructor() {
    super("Ticket categorization output was invalid");
    this.name = "CategorizePriorityOutputError";
  }
}

export interface CategorizePriorityResult {
  category: string | null;
  priority: (typeof priorityOptions)[number];
  rationale: string;
  categoryOptions: string[];
}

export async function suggestCategoryAndPriority(input: {
  title: string;
  description: string;
}): Promise<CategorizePriorityResult> {
  const { client, model } = getGeminiConfiguration();

  const categoryOptions = (
    await getTicketCategoryOptions()
  ).filter((category) => category.trim().length > 0);

  const outputSchema = categorizationSchema(categoryOptions);

  const safeTitle = maskPersonalInformation(
    input.title.slice(0, CATEGORIZE_TITLE_MAX_LENGTH)
  );

  const safeDescription = maskPersonalInformation(
    input.description.slice(
      0,
      CATEGORIZE_DESCRIPTION_MAX_LENGTH
    )
  );

  let response: Awaited<
    ReturnType<typeof client.models.generateContent>
  >;

  const timeoutController = new AbortController();
  const timeoutHandle = setTimeout(() => {
    timeoutController.abort();
  }, CATEGORIZE_TIMEOUT_MS);
  timeoutHandle.unref?.();

  try {
    response = await client.models.generateContent({
      model,
      contents: JSON.stringify({
        ticket: {
          title: safeTitle,
          description: safeDescription,
        },
        categoryOptions,
        priorityLabels: {
          P1: "Urgent",
          P2: "High",
          P3: "Normal",
          P4: "Low",
        },
      }),
      config: {
        abortSignal: timeoutController.signal,
        systemInstruction: categorizePriorityInstructions,
        responseMimeType: "application/json",
        responseJsonSchema: {
          type: "object",
          properties: {
            category: categoryOptions.length
              ? {
                  anyOf: [
                    {
                      type: "string",
                      enum: categoryOptions,
                    },
                    {
                      type: "null",
                    },
                  ],
                }
              : {
                  type: "null",
                },
            priority: {
              type: "string",
              enum: [...priorityOptions],
            },
            rationale: {
              type: "string",
            },
          },
          required: [
            "category",
            "priority",
            "rationale",
          ],
          additionalProperties: false,
        },
      },
    });
  } catch (error) {
    const providerError = error as {
      name?: string;
      message?: string;
      cause?: {
        name?: string;
        message?: string;
      };
    };

    console.error("Gemini provider request failed:", {
      name: providerError?.name,
      message: providerError?.message,
      causeName: providerError?.cause?.name,
      causeMessage: providerError?.cause?.message,
      timedOut: timeoutController.signal.aborted,
    });

    throw new CategorizePriorityProviderError();
  } finally {
    clearTimeout(timeoutHandle);
  }

  await recordAIUsage(consoleAIUsageLogger, {
    model,
    promptVersion: CATEGORIZE_PRIORITY_PROMPT_VERSION,
    providerUsage: response.usageMetadata,
  });

  let output: unknown;

  try {
    output = JSON.parse(response.text ?? "");
  } catch {
    throw new CategorizePriorityOutputError();
  }

  const result = outputSchema.safeParse(output);

  if (!result.success) {
    throw new CategorizePriorityOutputError();
  }

  return {
    category: result.data.category ?? null,
    priority: result.data.priority,
    rationale: result.data.rationale,
    categoryOptions,
  };
}