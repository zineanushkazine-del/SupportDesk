const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;
const DEFAULT_REQUEST_TIMEOUT_MS = 35_000;
const STREAM_REQUEST_TIMEOUT_MS = 65_000;

export class ApiError extends Error {
  public status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

function createRequestSignal(
  callerSignal: AbortSignal | null | undefined,
  timeoutMs: number
) {
  const controller = new AbortController();
  let timedOut = false;

  const handleCallerAbort = () => {
    controller.abort();
  };

  if (callerSignal) {
    if (callerSignal.aborted) {
      controller.abort();
    } else {
      callerSignal.addEventListener("abort", handleCallerAbort, { once: true });
    }
  }

  const timer = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  return {
    signal: controller.signal,
    didTimeout: () => timedOut,
    cleanup: () => {
      window.clearTimeout(timer);
      callerSignal?.removeEventListener("abort", handleCallerAbort);
    },
  };
}

export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const token = localStorage.getItem("token");
  const requestSignal = createRequestSignal(
    options.signal,
    DEFAULT_REQUEST_TIMEOUT_MS
  );

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      signal: requestSignal.signal,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });
  } catch (error) {
    if (requestSignal.didTimeout()) {
      throw new ApiError("The request timed out. Please try again.", 504);
    }
    throw error;
  } finally {
    requestSignal.cleanup();
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new ApiError(
      data?.error?.message || "Request failed",
      response.status
    );
  }

  return data as T;
}

export async function apiStreamRequest(
  endpoint: string,
  options: RequestInit = {}
): Promise<Response> {
  const token = localStorage.getItem("token");
  const requestSignal = createRequestSignal(
    options.signal,
    STREAM_REQUEST_TIMEOUT_MS
  );

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      signal: requestSignal.signal,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });
  } catch (error) {
    requestSignal.cleanup();
    if (requestSignal.didTimeout()) {
      throw new ApiError("AI unavailable — reply manually.", 504);
    }
    throw error;
  }

  requestSignal.cleanup();

  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new ApiError(data?.error?.message || "Request failed", response.status);
  }

  if (
    !response.headers.get("content-type")?.includes("text/event-stream") ||
    !response.body
  ) {
    throw new ApiError(
      "The reply service returned an invalid streaming response.",
      response.status
    );
  }

  return response;
}