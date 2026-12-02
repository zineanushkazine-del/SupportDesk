import { GoogleGenAI } from "@google/genai";
import { Agent, setGlobalDispatcher } from "undici";

import { env } from "../env";

export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

/**
 * Configure Undici's global dispatcher for Node.js fetch requests.
 * This helps prevent the Gemini SDK transport error:
 * "Undici globalDispatcher is not available."
 */
setGlobalDispatcher(
  new Agent({
    headersTimeout: 120_000,
    bodyTimeout: 120_000,
  })
);

export class GeminiConfigurationError extends Error {
  constructor() {
    super("Gemini is not configured. Please provide GEMINI_API_KEY.");
    this.name = "GeminiConfigurationError";
  }
}

export interface GeminiConfiguration {
  client: GoogleGenAI;
  model: string;
}

let geminiConfiguration: GeminiConfiguration | undefined;

export function isGeminiConfigured(): boolean {
  return Boolean(env.GEMINI_API_KEY?.trim());
}

export function getGeminiConfiguration(): GeminiConfiguration {
  if (!isGeminiConfigured()) {
    throw new GeminiConfigurationError();
  }

  if (!geminiConfiguration) {
    geminiConfiguration = {
      client: new GoogleGenAI({
        apiKey: env.GEMINI_API_KEY!,
      }),
      model: env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL,
    };
  }

  return geminiConfiguration;
}