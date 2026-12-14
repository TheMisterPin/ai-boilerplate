import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { assertSafeOutboundUrl } from "@/lib/security/ssrf";
import { rateLimit } from "@/lib/security/rate-limit";
import {
  resolveChatTarget,
  chatRequestSchema,
} from "@/lib/security/validation";
import { normalizeProviderError } from "@/lib/ai/errors";

describe("SSRF protection", () => {
  it("blocks localhost", async () => {
    await expect(assertSafeOutboundUrl("http://localhost/hook")).rejects.toThrow();
    await expect(assertSafeOutboundUrl("http://127.0.0.1/hook")).rejects.toThrow();
  });

  it("rejects credentials in URL", async () => {
    await expect(
      assertSafeOutboundUrl("https://user:pass@example.com/hook"),
    ).rejects.toThrow(/credentials/i);
  });
});

describe("rateLimit", () => {
  it("eventually blocks a hot key", () => {
    const key = `test-${Math.random()}`;
    let blocked = false;
    for (let i = 0; i < 50; i++) {
      const result = rateLimit(key, 5, 60_000);
      if (!result.ok) {
        blocked = true;
        break;
      }
    }
    expect(blocked).toBe(true);
  });
});

describe("validation", () => {
  it("resolves OpenRouter display labels to allowlisted ids", () => {
    const target = resolveChatTarget({
      provider: "OpenRouter",
      model: "Gemma 4 31B (free)",
    });
    expect(target.provider).toBe("openrouter");
    expect(target.model).toBe("google/gemma-4-31b-it:free");
  });

  it("rejects unknown models", () => {
    expect(() =>
      resolveChatTarget({ provider: "OpenAI", model: "gpt-secret" }),
    ).toThrow(/allowlisted/i);
  });

  it("validates chat payloads", () => {
    const parsed = chatRequestSchema.safeParse({
      messages: [{ role: "user", content: "Hello" }],
      provider: "OpenRouter",
      model: "Gemma 4 31B (free)",
    });
    expect(parsed.success).toBe(true);
  });
});

describe("error normalization", () => {
  it("maps 429 quota language to quota_exhausted", () => {
    const err = normalizeProviderError(
      "openrouter",
      429,
      JSON.stringify({ error: { message: "Insufficient quota" } }),
    );
    expect(err.normalized.code).toBe("quota_exhausted");
  });
});
