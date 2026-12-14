/** Shared demo limits — safe to import from validation and routes. */

export const LIMITS = {
  maxInputChars: Number(process.env.MAX_INPUT_CHARS ?? 8_000),
  /** Aggregate character budget across the conversation payload. */
  maxAggregateInputChars: Number(
    process.env.MAX_AGGREGATE_INPUT_CHARS ?? 24_000,
  ),
  maxMessages: Number(process.env.MAX_MESSAGES ?? 24),
  maxOutputTokens: Number(process.env.MAX_OUTPUT_TOKENS ?? 1_024),
  requestTimeoutMs: Number(process.env.REQUEST_TIMEOUT_MS ?? 45_000),
  rateLimitWindowMs: Number(process.env.RATE_LIMIT_WINDOW_MS ?? 60_000),
  rateLimitMax: Number(process.env.RATE_LIMIT_MAX ?? 20),
  /** IP-only short-window limit (independent of session cookie). */
  rateLimitIpMax: Number(process.env.RATE_LIMIT_IP_MAX ?? 40),
  /** Global daily chat request budget across all visitors (shared counter). */
  dailyRequestBudget: Number(process.env.DAILY_REQUEST_BUDGET ?? 500),
  maxUploadBytes: Number(process.env.MAX_UPLOAD_BYTES ?? 5 * 1024 * 1024),
  maxDocsPerSession: Number(process.env.MAX_DOCS_PER_SESSION ?? 12),
  maxChunksPerDoc: Number(process.env.MAX_CHUNKS_PER_DOC ?? 80),
  maxRetrievalChunks: Number(process.env.MAX_RETRIEVAL_CHUNKS ?? 4),
  sessionTtlMs: Number(process.env.SESSION_TTL_MS ?? 60 * 60 * 1000),
} as const;

export function clampMessages<T extends { content: string }>(
  messages: T[],
): T[] {
  const perMessage = messages.slice(-LIMITS.maxMessages).map((m) => ({
    ...m,
    content: m.content.slice(0, LIMITS.maxInputChars),
  }));
  return enforceAggregateBudget(perMessage, LIMITS.maxAggregateInputChars);
}

/** Drop oldest turns until the aggregate character budget fits. */
export function enforceAggregateBudget<T extends { content: string }>(
  messages: T[],
  maxChars = LIMITS.maxAggregateInputChars,
): T[] {
  const out = [...messages];
  let total = out.reduce((sum, m) => sum + m.content.length, 0);
  while (out.length > 1 && total > maxChars) {
    const removed = out.shift();
    total -= removed?.content.length ?? 0;
  }
  if (out.length === 1 && out[0].content.length > maxChars) {
    out[0] = {
      ...out[0],
      content: out[0].content.slice(-maxChars),
    };
  }
  return out;
}

export function trimConversationForClient<
  T extends { text: string; user?: boolean; error?: boolean },
>(
  turns: T[],
  maxMessages = LIMITS.maxMessages,
  maxAggregate = LIMITS.maxAggregateInputChars,
): T[] {
  const clean = turns.filter((t) => t.text && !t.error).slice(-maxMessages);
  const asMessages = clean.map((t) => ({
    turn: t,
    content: t.text.slice(0, LIMITS.maxInputChars),
  }));
  const trimmed = enforceAggregateBudget(asMessages, maxAggregate);
  return trimmed.map((m) => ({
    ...m.turn,
    text: m.content,
  }));
}
