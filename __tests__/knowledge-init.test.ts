import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

describe("ensureDefaultKnowledge", () => {
  it("seeds demo docs idempotently", async () => {
    const { ensureDefaultKnowledge, listDocuments } = await import(
      "@/lib/rag/store"
    );
    const session = `seed-${Math.random().toString(36).slice(2)}`;
    const first = await ensureDefaultKnowledge(session);
    const second = await ensureDefaultKnowledge(session);
    expect(first.length).toBeGreaterThan(0);
    expect(second.length).toBe(first.length);
    expect((await listDocuments(session)).map((d) => d.id).sort()).toEqual(
      first.map((d) => d.id).sort(),
    );
  });
});

describe("ingestDocument session cap", () => {
  it("rejects a new document when an arbitrary unused id is supplied at capacity", async () => {
    const { ensureDefaultKnowledge, ingestDocument, listDocuments } =
      await import("@/lib/rag/store");
    const { LIMITS } = await import("@/lib/security/limits");
    const session = `cap-${Math.random().toString(36).slice(2)}`;
    await ensureDefaultKnowledge(session);
    const existing = await listDocuments(session);

    // Fill up to the session cap with tiny text uploads.
    for (let i = existing.length; i < LIMITS.maxDocsPerSession; i++) {
      const bytes = Uint8Array.from(
        new TextEncoder().encode(`doc ${i}`),
      ).buffer;
      await ingestDocument(session, {
        name: `extra-${i}.txt`,
        bytes,
        mimeType: "text/plain",
      });
    }

    const full = await listDocuments(session);
    expect(full.length).toBe(LIMITS.maxDocsPerSession);

    const bytes = Uint8Array.from(
      new TextEncoder().encode("bypass attempt"),
    ).buffer;
    await expect(
      ingestDocument(session, {
        id: "brand-new-attacker-id",
        name: "bypass.txt",
        bytes,
        mimeType: "text/plain",
      }),
    ).rejects.toThrow(/document limit/i);
  });
});
