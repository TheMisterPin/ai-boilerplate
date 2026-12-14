import { LIMITS } from "@/lib/security/limits";

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

function prune(now: number) {
  if (buckets.size < 2_000) return;
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}

/**
 * Best-effort in-memory rate limiter.
 * On Vercel this is per-instance (not globally consistent) — fine for a free demo.
 */
export function rateLimit(
  key: string,
  max = LIMITS.rateLimitMax,
  windowMs = LIMITS.rateLimitWindowMs,
): { ok: boolean; remaining: number; resetAt: number } {
  const now = Date.now();
  prune(now);
  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    const bucket = { count: 1, resetAt: now + windowMs };
    buckets.set(key, bucket);
    return { ok: true, remaining: max - 1, resetAt: bucket.resetAt };
  }
  if (existing.count >= max) {
    return { ok: false, remaining: 0, resetAt: existing.resetAt };
  }
  existing.count += 1;
  return {
    ok: true,
    remaining: max - existing.count,
    resetAt: existing.resetAt,
  };
}

export function clientKey(request: Request, sessionId?: string): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const ip = forwarded?.split(",")[0]?.trim() || "unknown";
  return `${ip}:${sessionId ?? "anon"}`;
}
