import { NextFunction, Response } from "express";

import { AuthRequest } from "../auth.middleware";
import {
  createSuggestReplyStream,
  getSuggestReplyContext,
  SuggestReplyEmptyContextError,
  SuggestReplyProviderError,
  SuggestReplyTicketNotFoundError,
  SUGGEST_REPLY_PROMPT_VERSION,
} from "../ai/suggest-reply.service";
import {
  getGeminiConfiguration,
  isGeminiConfigured,
  GeminiConfigurationError,
} from "../ai/client";
import {
  consoleAIUsageLogger,
  recordAIUsage,
} from "../ai/usage-logger";
import {
  CategorizePriorityOutputError,
  CategorizePriorityProviderError,
  suggestCategoryAndPriority,
} from "../ai/categorize-priority.service";
import { categorizePriorityRequestSchema } from "../ai/categorize-priority.validation";

const AI_RATE_LIMIT_MAX_REQUESTS = 10;
const AI_RATE_LIMIT_WINDOW_MS = 60_000;
const AI_SUGGEST_REPLY_TIMEOUT_MS = 60_000;
const AI_UNAVAILABLE_MESSAGE = "AI unavailable — reply manually.";

const aiRateLimit = new Map<
  string,
  { count: number; windowStart: number }
>();

function isRateLimited(userId: string): boolean {
  const now = Date.now();
  const current = aiRateLimit.get(userId);

  if (
    !current ||
    now - current.windowStart >= AI_RATE_LIMIT_WINDOW_MS
  ) {
    aiRateLimit.set(userId, {
      count: 1,
      windowStart: now,
    });

    return false;
  }

  if (current.count >= AI_RATE_LIMIT_MAX_REQUESTS) {
    return true;
  }

  current.count += 1;
  return false;
}

function writeApiError(
  res: Response,
  status: number,
  message: string
) {
  res.status(status).json({
    data: null,
    error: { message },
    meta: null,
  });
}

function writeAIUnavailable(res: Response) {
  writeApiError(res, 503, AI_UNAVAILABLE_MESSAGE);
}

function writeRateLimitError(res: Response) {
  writeApiError(
    res,
    429,
    "Too many AI requests. Please try again in a minute."
  );
}

function writeSseEvent(
  res: Response,
  event: string,
  data: Record<string, unknown>
) {
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

async function recordUsage(
  usage: import("../ai/usage-logger").ProviderTokenUsage | null
) {
  const { model } = getGeminiConfiguration();

  return recordAIUsage(consoleAIUsageLogger, {
    model,
    promptVersion: SUGGEST_REPLY_PROMPT_VERSION,
    providerUsage: usage,
  });
}

export const suggestReply = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  if (!req.user) {
    writeApiError(res, 401, "Authentication required");
    return;
  }

  if (req.user.role !== "agent" && req.user.role !== "admin") {
    writeApiError(
      res,
      403,
      "You do not have permission to access this resource"
    );
    return;
  }

  if (isRateLimited(req.user.userId)) {
    writeRateLimitError(res);
    return;
  }

  if (!isGeminiConfigured()) {
    writeAIUnavailable(res);
    return;
  }

  const abortController = new AbortController();
  let clientDisconnected = false;
  let timedOut = false;
  let generatedText = false;

  const timeoutHandle = setTimeout(() => {
    timedOut = true;
    abortController.abort();
  }, AI_SUGGEST_REPLY_TIMEOUT_MS);
  timeoutHandle.unref?.();

  const handleClose = () => {
    if (!res.writableEnded) {
      clientDisconnected = true;
      abortController.abort();
    }
  };

  res.on("close", handleClose);

  try {
    const ticketId = String(req.params.ticketId);

    const context = await getSuggestReplyContext(
      ticketId,
      req.user.userId,
      req.user.role
    );

    if (clientDisconnected) {
      return;
    }

    const stream = await createSuggestReplyStream(
      context,
      abortController.signal
    );

    if (clientDisconnected) {
      return;
    }

    res.status(200).set({
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });

    res.flushHeaders();

    let completed = false;

    for await (const event of stream) {
      if (clientDisconnected) {
        return;
      }

      if (timedOut || abortController.signal.aborted) {
        throw new SuggestReplyProviderError();
      }

      if (event.type === "delta") {
        if (event.text.length > 0) {
          generatedText = true;
          writeSseEvent(res, "delta", {
            text: event.text,
          });
        }

        continue;
      }

      const usageRecord = await recordUsage(event.usage);

      if (event.type === "provider_error") {
        throw new SuggestReplyProviderError();
      }

      completed = true;

      if (!generatedText) {
        writeSseEvent(res, "error", {
          message: AI_UNAVAILABLE_MESSAGE,
        });

        res.end();
        return;
      }

      writeSseEvent(res, "complete", {
        usage: event.usage
          ? {
              inputTokens: usageRecord.inputTokens,
              outputTokens: usageRecord.outputTokens,
              totalTokens: event.usage.total_tokens ?? null,
            }
          : null,
        estimatedCostUsd: usageRecord.estimatedCostUsd,
      });

      res.end();
      return;
    }

    if (!completed && !clientDisconnected) {
      await recordUsage(null);

      writeSseEvent(res, "error", {
        message: AI_UNAVAILABLE_MESSAGE,
      });

      res.end();
    }
  } catch (error) {
    if (clientDisconnected) {
      return;
    }

    if (res.headersSent) {
      writeSseEvent(res, "error", {
        message: AI_UNAVAILABLE_MESSAGE,
      });

      res.end();
      return;
    }

    if (timedOut) {
      writeAIUnavailable(res);
      return;
    }

    if (error instanceof SuggestReplyTicketNotFoundError) {
      writeApiError(res, 404, "Ticket not found");
      return;
    }

    if (error instanceof GeminiConfigurationError) {
      writeAIUnavailable(res);
      return;
    }

    if (error instanceof SuggestReplyEmptyContextError) {
      writeApiError(
        res,
        422,
        "There is not enough ticket information to draft a reply."
      );
      return;
    }

    if (error instanceof SuggestReplyProviderError) {
      writeApiError(res, 502, AI_UNAVAILABLE_MESSAGE);
      return;
    }

    next(error);
  } finally {
    clearTimeout(timeoutHandle);
    res.off("close", handleClose);
  }
};

export const categorizePriority = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> => {
  if (!req.user) {
    writeApiError(res, 401, "Authentication required");
    return;
  }

  if (isRateLimited(req.user.userId)) {
    writeRateLimitError(res);
    return;
  }

  if (!isGeminiConfigured()) {
    writeAIUnavailable(res);
    return;
  }

  const input = categorizePriorityRequestSchema.safeParse(req.body);

  if (!input.success) {
    writeApiError(
      res,
      400,
      "A valid ticket title and description are required."
    );
    return;
  }

  try {
    const suggestion = await suggestCategoryAndPriority(input.data);

    res.status(200).json({
      data: suggestion,
      error: null,
      meta: null,
    });
  } catch (error) {
    if (error instanceof GeminiConfigurationError) {
      writeAIUnavailable(res);
      return;
    }

    if (error instanceof CategorizePriorityProviderError) {
      writeApiError(res, 502, AI_UNAVAILABLE_MESSAGE);
      return;
    }

    if (error instanceof CategorizePriorityOutputError) {
      writeApiError(
        res,
        502,
        "The AI returned an invalid category or priority suggestion."
      );
      return;
    }

    next(error);
  }
};