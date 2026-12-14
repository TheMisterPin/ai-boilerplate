import { describe, expect, it } from "vitest";
import { Bm25Retriever, tokenize } from "@/lib/rag/bm25";
import { chunkText } from "@/lib/rag/chunk";
import { parseGroundedResponse } from "@/lib/rag/context";
import type { StoredDocument } from "@/lib/rag/types";

describe("tokenize", () => {
  it("drops stopwords and lowercases", () => {
    expect(tokenize("The Returns Policy for our bags")).toEqual([
      "returns",
      "policy",
      "bags",
    ]);
  });
});

describe("chunkText", () => {
  it("creates overlapping chunks for long text", () => {
    const text = Array.from({ length: 40 }, (_, i) => `Sentence number ${i}.`).join(" ");
    const chunks = chunkText("d1", "doc.txt", text, 80, 20, 10);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks[0].documentId).toBe("d1");
  });
});

describe("Bm25Retriever", () => {
  it("ranks relevant refund content higher", () => {
    const retriever = new Bm25Retriever();
    retriever.index([
      {
        id: "a:0",
        documentId: "a",
        documentName: "returns.pdf",
        index: 0,
        text: "Refunds take 5 to 7 business days after inspection.",
      },
      {
        id: "b:0",
        documentId: "b",
        documentName: "care.pdf",
        index: 0,
        text: "Spot clean canvas with mild soap and cold water.",
      },
    ]);
    const hits = retriever.search("How long do refunds take?", 2);
    expect(hits[0]?.chunk.documentId).toBe("a");
  });
});

describe("parseGroundedResponse", () => {
  it("keeps only allowlisted citations", () => {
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
          body: "returns body",
          createdAt: 1,
          updatedAt: 1,
        },
      ],
    ]);
    const grounded = parseGroundedResponse(
      JSON.stringify({
        answer: "Refunds take a week.",
        citations: ["seed-0", "fabricated-id"],
      }),
      docs,
      true,
    );
    expect(grounded.answer).toContain("Refunds");
    expect(grounded.citations.map((c) => c.id)).toEqual(["seed-0"]);
    expect(grounded.grounded).toBe(true);
  });
});
