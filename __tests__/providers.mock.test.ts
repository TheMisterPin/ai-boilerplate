import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

describe("OpenAI-compatible provider (mocked HTTP)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
    delete process.env.OPENROUTER_API_KEY;
  });

  it("streams deltas from SSE payloads", async () => {
    process.env.OPENROUTER_API_KEY = "test-key";
    const chunks = [
      'data: {"choices":[{"delta":{"content":"Hello"}}]}\n\n',
      'data: {"choices":[{"delta":{"content":" world"}}]}\n\n',
      "data: [DONE]\n\n",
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
    const events = [];
    for await (const event of provider.stream({
      provider: "openrouter",
      model: "google/gemma-4-31b-it:free",
      messages: [{ role: "user", content: "Hi" }],
    })) {
      events.push(event);
    }
    const text = events
      .filter((e) => e.type === "delta")
      .map((e) => (e.type === "delta" ? e.text : ""))
      .join("");
    expect(text).toBe("Hello world");
    expect(events.at(-1)?.type).toBe("done");
  });

  it("normalizes missing credentials", async () => {
    const { createOpenAiCompatibleProvider } = await import(
      "@/lib/ai/providers/openai-compatible"
    );
    const provider = createOpenAiCompatibleProvider("openrouter");
    await expect(
      provider.complete({
        provider: "openrouter",
        model: "google/gemma-4-31b-it:free",
        messages: [{ role: "user", content: "Hi" }],
      }),
    ).rejects.toMatchObject({
      normalized: { code: "missing_credentials" },
    });
  });
});
