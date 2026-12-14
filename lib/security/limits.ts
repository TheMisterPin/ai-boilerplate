/** Shared demo limits — safe to import from validation and routes. */

export const LIMITS = {
  maxInputChars: Number(process.env.MAX_INPUT_CHARS ?? 8_000),
  maxMessages: Number(process.env.MAX_MESSAGES ?? 24),
  maxOutputTokens: Number(process.env.MAX_OUTPUT_TOKENS ?? 1_024),
  requestTimeoutMs: Number(process.env.REQUEST_TIMEOUT_MS ?? 45_000),
  rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS ?? 60_000),
  rateLimitMax: Number(process.env.RATE_LIMIT_MAX ?? 20),
  maxUploadBytes: Number(process.env.MAX_UPLOAD_BYTES ?? 5 * 1024 * 1024),
  maxDocsPerSession: Number(process.env.MAX_DOCS_PER_SESSION ?? 12),
  maxChunksPerDoc: Number(process.env.MAX_CHUNKS_PER_DOC ?? 80),
  maxRetrievalChunks: Number(process.env.MAX_RETRIEVAL_CHUNKS ?? 4),
  sessionTtlMs: Number(process.env.SESSION_TTL_MS ?? 60 * 60 * 1000),
} as const;

export function clampMessages<T extends { content: string }>(
  messages: T[],
): T[] {
  return messages.slice(-LIMITS.maxMessages).map((m) => ({
    ...m,
    content: m.content.slice(0, LIMITS.maxInputChars),
  }));
}
