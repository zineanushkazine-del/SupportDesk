import { readFileSync } from "node:fs";
import path from "node:path";

import { listRecentTicketComments } from "../services/comment.service";
import { fetchTicketById } from "../services/ticket.service";
import { getGeminiConfiguration } from "./client";
import type { ProviderTokenUsage } from "./usage-logger";

export const SUGGEST_REPLY_PROMPT_VERSION = "suggest-reply.v1";
export const SUGGEST_REPLY_RECENT_COMMENT_LIMIT = 10;

export const SUGGEST_REPLY_TITLE_MAX_LENGTH = 200;
export const SUGGEST_REPLY_DESCRIPTION_MAX_LENGTH = 5_000;
export const SUGGEST_REPLY_COMMENT_MAX_LENGTH = 2_000;

const suggestReplyInstructions = readFileSync(
  path.join(__dirname, "prompts", "suggest-reply.v1.md"),
  "utf8"
).trim();

export class SuggestReplyTicketNotFoundError extends Error {
  constructor() {
    super("Ticket not found");
    this.name = "SuggestReplyTicketNotFoundError";
  }
}

export class SuggestReplyEmptyContextError extends Error {
  constructor() {
    super("Ticket context is empty");
    this.name = "SuggestReplyEmptyContextError";
  }
}

export class SuggestReplyProviderError extends Error {
  constructor() {
    super("Reply generation failed");
    this.name = "SuggestReplyProviderError";
  }
}

export interface SuggestReplyContext {
  ticket: {
    id: string;
    title: string;
    description: string;
    status: string;
    priority: string;
  };
  recentComments: Array<{
    content: string;
    createdAt: string;
  }>;
}

export type SuggestReplyStreamEvent =
  | { type: "delta"; text: string }
  | {
      type: "completed";
      usage: (ProviderTokenUsage & { total_tokens?: number }) | null;
    }
  | {
      type: "provider_error";
      usage: (ProviderTokenUsage & { total_tokens?: number }) | null;
    };

export interface SuggestReplyStream
  extends AsyncIterable<SuggestReplyStreamEvent> {}

export async function getSuggestReplyContext(
  ticketId: string,
  userId: string,
  role: "agent" | "admin"
): Promise<SuggestReplyContext> {
  const ticket = await fetchTicketById(ticketId, userId, role);

  if (!ticket) {
    throw new SuggestReplyTicketNotFoundError();
  }

  const comments = await listRecentTicketComments(
    ticketId,
    userId,
    role,
    SUGGEST_REPLY_RECENT_COMMENT_LIMIT
  );

  if (!comments) {
    throw new SuggestReplyTicketNotFoundError();
  }

  const context: SuggestReplyContext = {
    ticket: {
      id: ticket.id,
      title: ticket.title.slice(0, SUGGEST_REPLY_TITLE_MAX_LENGTH),
      description: ticket.description.slice(
        0,
        SUGGEST_REPLY_DESCRIPTION_MAX_LENGTH
      ),
      status: ticket.status,
      priority: ticket.priority,
    },
    recentComments: comments.map((comment) => ({
      content: comment.content.slice(
        0,
        SUGGEST_REPLY_COMMENT_MAX_LENGTH
      ),
      createdAt: comment.createdAt.toISOString(),
    })),
  };

  const hasContext = [
    context.ticket.title,
    context.ticket.description,
    ...context.recentComments.map((comment) => comment.content),
  ].some((value) => value.trim().length > 0);

  if (!hasContext) {
    throw new SuggestReplyEmptyContextError();
  }

  return context;
}

export async function createSuggestReplyStream(
  context: SuggestReplyContext,
  signal: AbortSignal
): Promise<SuggestReplyStream> {
  const { client, model } = getGeminiConfiguration();

  let providerStream: Awaited<
    ReturnType<typeof client.models.generateContentStream>
  >;

  try {
    providerStream = await client.models.generateContentStream({
      model,
      contents: JSON.stringify(context),
      config: {
        systemInstruction: suggestReplyInstructions,
        abortSignal: signal,
      },
    });
  } catch {
    throw new SuggestReplyProviderError();
  }

  return {
    async *[Symbol.asyncIterator]() {
      let usage: ProviderTokenUsage | null = null;

      try {
        for await (const chunk of providerStream) {
          if (chunk.usageMetadata) {
            usage = chunk.usageMetadata;
          }

          if (chunk.text) {
            yield { type: "delta", text: chunk.text };
          }
        }
      } catch {
        yield { type: "provider_error", usage };
        return;
      }

      yield { type: "completed", usage };
    },
  };
}