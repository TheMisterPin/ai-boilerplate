import { LIMITS } from "@/lib/security/limits";
import { supabaseConfigured } from "@/lib/rag/persistence/supabase";

interface Bucket {
  count: number;
  resetAt: number;
}

export interface RateLimitResult {
  ok: boolean;
  remaining: number;
  resetAt: number;
  scope: string;
}

const memoryBuckets = new Map<string, Bucket>();

function pruneMemory(now: number) {
  if (memoryBuckets.size < 2_000) return;
  for (const [key, bucket] of memoryBuckets) {
    if (bucket.resetAt <= now) memoryBuckets.delete(key);
  }
}

function memoryRateLimit(
  key: string,
  max: number,
  windowMs: number,
): RateLimitResult {
  const now = Date.now();
  pruneMemory(now);
  const existing = memoryBuckets.get(key);
  if (!existing || existing.resetAt <= now) {
    const bucket = { count: 1, resetAt: now + windowMs };
    memoryBuckets.set(key, bucket);
    return { ok: true, remaining: max - 1, resetAt: bucket.resetAt, scope: key };
  }
  if (existing.count >= max) {
    return { ok: false, remaining: 0, resetAt: existing.resetAt, scope: key };
  }
  existing.count += 1;
  return {
    ok: true,
    remaining: max - existing.count,
    resetAt: existing.resetAt,
    scope: key,
  };
}

async function sharedRateLimit(
  key: string,
  max: number,
  windowMs: number,
): Promise<RateLimitResult> {
  if (!supabaseConfigured()) {
    return memoryRateLimit(key, max, windowMs);
  }

  const url = process.env.SUPABASE_URL!.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!.trim();
  const now = Date.now();

  const headers = {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    "Content-Type": "application/json",
    Prefer: "return=representation",
  };

  const getRes = await fetch(
    `${url}/rest/v1/resolve_rate_limits?bucket_key=eq.${encodeURIComponent(key)}&select=*`,
    { headers, cache: "no-store" },
  );
  if (!getRes.ok) {
    // Fall back to memory if the shared store is unavailable.
    return memoryRateLimit(key, max, windowMs);
  }
  const rows = (await getRes.json()) as {
    bucket_key: string;
    count: number;
    reset_at: number;
  }[];
  const existing = rows[0];

  let count = 1;
  let resetAt = now + windowMs;
  if (existing && existing.reset_at > now) {
    if (existing.count >= max) {
      return {
        ok: false,
        remaining: 0,
        resetAt: existing.reset_at,
        scope: key,
      };
    }
    count = existing.count + 1;
    resetAt = existing.reset_at;
  }

  const upsertRes = await fetch(`${url}/rest/v1/resolve_rate_limits`, {
    method: "POST",
    headers: {
      ...headers,
      Prefer: "resolution=merge-duplicates,return=representation",
    },
    body: JSON.stringify({
      bucket_key: key,
      count,
      reset_at: resetAt,
    }),
  });
  if (!upsertRes.ok) {
    return memoryRateLimit(key, max, windowMs);
  }

  return {
    ok: true,
    remaining: Math.max(0, max - count),
    resetAt,
    scope: key,
  };
}

/** Short-window limiter (memory or shared Supabase). */
export async function rateLimit(
  key: string,
  max = LIMITS.rateLimitMax,
  windowMs = LIMITS.rateLimitWindowMs,
): Promise<RateLimitResult> {
  return sharedRateLimit(key, max, windowMs);
}

/** Synchronous memory-only helper for unit tests. */
export function rateLimitMemory(
  key: string,
  max = LIMITS.rateLimitMax,
  windowMs = LIMITS.rateLimitWindowMs,
): RateLimitResult {
  return memoryRateLimit(key, max, windowMs);
}

export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded?.split(",")[0]?.trim() || "unknown";
}

export function clientKey(request: Request, sessionId?: string): string {
  return `${clientIp(request)}:${sessionId ?? "anon"}`;
}

/**
 * Enforce IP window + optional session window + global daily budget.
 * IP limit is independent of the session cookie.
 */
export async function enforceChatRateLimits(
  request: Request,
  sessionId: string,
): Promise<
  | { ok: true; remaining: number; resetAt: number }
  | { ok: false; status: number; error: { code: string; message: string; retryable?: boolean }; remaining: number; resetAt: number }
> {
  const ip = clientIp(request);
  const dayKey = `daily:${new Date().toISOString().slice(0, 10)}`;

  const ipLimit = await rateLimit(
    `ip:${ip}`,
    LIMITS.rateLimitIpMax,
    LIMITS.rateLimitWindowMs,
  );
  if (!ipLimit.ok) {
    return {
      ok: false,
      status: 429,
      remaining: 0,
      resetAt: ipLimit.resetAt,
      error: {
        code: "rate_limited",
        message: "Too many requests from this network. Please wait and try again.",
        retryable: true,
      },
    };
  }

  const sessionLimit = await rateLimit(
    `session:${sessionId}`,
    LIMITS.rateLimitMax,
    LIMITS.rateLimitWindowMs,
  );
  if (!sessionLimit.ok) {
    return {
      ok: false,
      status: 429,
      remaining: 0,
      resetAt: sessionLimit.resetAt,
      error: {
        code: "rate_limited",
        message: "Too many requests for this session. Please wait and try again.",
        retryable: true,
      },
    };
  }

  const daily = await rateLimit(
    dayKey,
    LIMITS.dailyRequestBudget,
    24 * 60 * 60 * 1000,
  );
  if (!daily.ok) {
    return {
      ok: false,
      status: 429,
      remaining: 0,
      resetAt: daily.resetAt,
      error: {
        code: "rate_limited",
        message:
          "The public demo’s daily request budget is exhausted. Try again tomorrow.",
        retryable: true,
      },
    };
  }

  return {
    ok: true,
    remaining: Math.min(ipLimit.remaining, sessionLimit.remaining, daily.remaining),
    resetAt: Math.min(ipLimit.resetAt, sessionLimit.resetAt, daily.resetAt),
  };
}
