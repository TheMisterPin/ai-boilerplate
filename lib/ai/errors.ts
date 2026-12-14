import type { NormalizedAiError, ProviderId } from "./types";

export class AiError extends Error {
  readonly normalized: NormalizedAiError;

  constructor(error: NormalizedAiError) {
    super(error.message);
    this.name = "AiError";
    this.normalized = error;
  }

  toJSON(): NormalizedAiError {
    return this.normalized;
  }
}

export function normalizeProviderError(
  provider: ProviderId,
  status: number,
  body: string,
): AiError {
  const lower = body.toLowerCase();
  let code: NormalizedAiError["code"] = "provider_error";
  let retryable = false;
  let message = `Provider ${provider} returned HTTP ${status}.`;

  if (status === 401 || status === 403) {
    code = "unauthorized";
    message =
      "The configured API key was rejected. Check server credentials for this provider.";
  } else if (status === 404) {
    code = "model_unavailable";
    message = "The selected model is unavailable for this provider.";
  } else if (status === 408 || status === 504) {
    code = "timeout";
    message = "The provider timed out. Try again with a shorter prompt.";
    retryable = true;
  } else if (status === 429) {
    if (
      /quota|billing|insufficient|exceeded.*credit|payment/i.test(body) ||
      lower.includes("quota")
    ) {
      code = "quota_exhausted";
      message =
        "Provider quota is exhausted. Wait or switch provider/model, or add credits.";
    } else {
      code = "rate_limited";
      message = "Provider rate limit hit. Wait a moment and retry.";
      retryable = true;
    }
  } else if (status >= 500) {
    code = "provider_error";
    message = "The provider had an internal error. Retry shortly.";
    retryable = true;
  } else if (status === 400) {
    code = "invalid_request";
    message = truncateDetail(body) || "The provider rejected the request.";
  }

  if (body && code === "provider_error") {
    const detail = truncateDetail(body);
    if (detail) message = detail;
  }

  return new AiError({ code, message, status, provider, retryable });
}

function truncateDetail(body: string, max = 280): string {
  try {
    const parsed = JSON.parse(body) as {
      error?: { message?: string } | string;
      message?: string;
    };
    const raw =
      (typeof parsed.error === "string"
        ? parsed.error
        : parsed.error?.message) ||
      parsed.message ||
      body;
    return String(raw).slice(0, max);
  } catch {
    return body.slice(0, max);
  }
}

export function toPublicError(error: unknown): NormalizedAiError {
  if (error instanceof AiError) return error.normalized;
  if (error instanceof DOMException && error.name === "AbortError") {
    return {
      code: "cancelled",
      message: "Request was cancelled.",
      retryable: false,
    };
  }
  if (error instanceof Error && /aborted|timeout/i.test(error.message)) {
    return {
      code: "timeout",
      message: "Request timed out.",
      retryable: true,
    };
  }
  return {
    code: "internal",
    message:
      error instanceof Error
        ? error.message.slice(0, 280)
        : "Unexpected server error.",
    retryable: false,
  };
}
