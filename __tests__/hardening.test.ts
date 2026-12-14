import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { parseGroundedResponse } from "@/lib/rag/context";
import { createMemoryPersistence } from "@/lib/rag/persistence/memory";
import type { StoredDocument } from "@/lib/rag/types";
import {
  enforceAggregateBudget,
  trimConversationForClient,
  LIMITS,
} from "@/lib/security/limits";
import { rateLimitMemory, clientIp } from "@/lib/security/rate-limit";
import { assertModelAllowed, paidModelsAllowed } from "@/lib/ai/models";
import { resolveChatTarget } from "@/lib/security/validation";

describe("aggregate input budget", () => {
  it("drops oldest messages until under the budget", () => {
    const messages = [
      { content: "a".repeat(100) },
      { content: "b".repeat(100) },
      { content: "c".repeat(100) },
    ];
    const trimmed = enforceAggregateBudget(messages, 150);
    expect(trimmed.length).toBeLessThan(messages.length);
    expect(trimmed.reduce((s, m) => s + m.content.length, 0)).toBeLessThanOrEqual(
      150,
    );
  });

  it("trims client conversation history", () => {
    const turns = Array.from({ length: 40 }, (_, i) => ({
      text: `turn-${i}-${"x".repeat(50)}`,
      user: i % 2 === 0,
    }));
    const trimmed = trimConversationForClient(turns, 10, 400);
    expect(trimmed.length).toBeLessThanOrEqual(10);
    expect(trimmed.reduce((s, t) => s + t.text.length, 0)).toBeLessThanOrEqual(
      400,
    );
  });
});

describe("document limit bypass", () => {
  it("counts unknown IDs as new documents", async () => {
    const store = createMemoryPersistence();
    const session = "s-limit";
    for (let i = 0; i < LIMITS.maxDocsPerSession; i++) {
      await store.upsertDocument(
        session,
        {
          id: `doc-${i}`,
          name: `f-${i}.txt`,
          size: "1 KB",
          date: "today",
          status: "Indexed",
          mimeType: "text/plain",
          body: "body",
          createdAt: i,
          updatedAt: i,
        },
        [],
      );
    }
    const docs = await store.listDocuments(session);
    expect(docs.length).toBe(LIMITS.maxDocsPerSession);
    const existing = await store.getDocument(session, "attacker-id");
    expect(existing).toBeUndefined();
  });
});

describe("grounded citations", () => {
  const docs = new Map<string, StoredDocument>([
    [
      "seed-0",
      {
        id: "seed-0",
        name: "Returns.pdf",
        size: "1 KB",
        date: "today",
        status: "Indexed",
        mimeType: "text/plain",
        body: "returns",
        createdAt: 1,
        updatedAt: 1,
      },
    ],
    [
      "seed-1",
      {
        id: "seed-1",
        name: "Shipping.pdf",
        size: "1 KB",
        date: "today",
        status: "Indexed",
        mimeType: "text/plain",
        body: "shipping",
        createdAt: 1,
        updatedAt: 1,
      },
    ],
  ]);

  it("keeps multiple allowlisted citations and marks grounded", () => {
    const result = parseGroundedResponse(
      JSON.stringify({
        answer: "See policy.",
        citations: ["seed-0", "seed-1", "nope"],
        unsupported: false,
      }),
      docs,
      true,
    );
    expect(result.citations.map((c) => c.id)).toEqual(["seed-0", "seed-1"]);
    expect(result.grounded).toBe(true);
    expect(result.structured).toBe(true);
  });

  it("does not mark grounded when KB mode had no citations", () => {
    const result = parseGroundedResponse(
      JSON.stringify({
        answer: "I could not find that.",
        citations: [],
        unsupported: true,
      }),
      docs,
      false,
    );
    expect(result.grounded).toBe(false);
    expect(result.unsupported).toBe(true);
  });

  it("flags invalid structured responses", () => {
    const result = parseGroundedResponse("not-json", docs, true);
    expect(result.structured).toBe(false);
    expect(result.grounded).toBe(false);
    expect(result.unsupported).toBe(true);
  });
});

describe("IP rate limit independent of session", () => {
  it("limits by IP key without needing a session id", () => {
    const key = `ip:test-${Math.random()}`;
    let blocked = false;
    for (let i = 0; i < 20; i++) {
      if (!rateLimitMemory(key, 3, 60_000).ok) {
        blocked = true;
        break;
      }
    }
    expect(blocked).toBe(true);
  });

  it("reads client IP from x-forwarded-for", () => {
    const req = new Request("http://localhost/api/chat", {
      headers: { "x-forwarded-for": "203.0.113.9, 10.0.0.1" },
    });
    expect(clientIp(req)).toBe("203.0.113.9");
  });
});

describe("paid model gate", () => {
  const original = process.env.ALLOW_PAID_MODELS;

  beforeEach(() => {
    delete process.env.ALLOW_PAID_MODELS;
  });

  it("blocks paid OpenAI models by default", () => {
    expect(paidModelsAllowed()).toBe(false);
    expect(() => assertModelAllowed("openai", "gpt-4o-mini")).toThrow(/Paid model/);
    expect(() =>
      resolveChatTarget({ provider: "OpenAI", model: "GPT-4o mini" }),
    ).toThrow(/Paid model|disabled/i);
  });

  it("allows free OpenRouter models", () => {
    expect(() =>
      assertModelAllowed("openrouter", "google/gemma-4-31b-it:free"),
    ).not.toThrow();
  });

  it("allows paid models when explicitly enabled", () => {
    process.env.ALLOW_PAID_MODELS = "true";
    expect(paidModelsAllowed()).toBe(true);
    expect(() => assertModelAllowed("openai", "gpt-4o-mini")).not.toThrow();
    process.env.ALLOW_PAID_MODELS = original;
  });
});

describe("SSE embedded provider errors", () => {
  it("surfaces error objects inside stream chunks", async () => {
    process.env.OPENROUTER_API_KEY = "test-key";
    const chunks = [
      'data: {"error":{"message":"Upstream overloaded"}}\n\n',
    ];
    const stream = new ReadableStream({
      start(controller) {
        const encoder = new TextEncoder();
        for (const c of chunks) controller.enqueue(encoder.encode(c));
        controller.close();
      },
    });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(stream, {
          status: 200,
          headers: { "Content-Type": "text/event-stream" },
        }),
      ),
    );
    const { createOpenAiCompatibleProvider } = await import(
      "@/lib/ai/providers/openai-compatible"
    );
    const provider = createOpenAiCompatibleProvider("openrouter");
    await expect(async () => {
      for await (const _ of provider.stream({
        provider: "openrouter",
        model: "google/gemma-4-31b-it:free",
        messages: [{ role: "user", content: "Hi" }],
      })) {
        // consume
      }
    }).rejects.toMatchObject({
      normalized: expect.objectContaining({
        message: expect.stringMatching(/Upstream overloaded|Provider/i),
      }),
    });
    vi.unstubAllGlobals();
    delete process.env.OPENROUTER_API_KEY;
  });
});
