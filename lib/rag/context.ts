import type { RetrievalHit, StoredDocument } from "./types";

export interface GroundedAnswer {
  answer: string;
  /** Only citation IDs that exist in retrieved hits / documents. */
  citations: StoredDocument[];
}

/**
 * Build a system addendum with numbered sources.
 * Models may only cite source ids from this list — never invent others.
 */
export function buildKnowledgePrompt(hits: RetrievalHit[]): string {
  if (!hits.length) {
    return [
      "Knowledge base mode is ON, but no relevant indexed passages were found for this question.",
      "Say you could not find that in the knowledge base. Do not invent policies or citations.",
    ].join(" ");
  }

  const blocks = hits.map((hit, i) => {
    const n = i + 1;
    return [
      `[source_id=${hit.chunk.documentId} #${n}] ${hit.chunk.documentName}`,
      hit.chunk.text,
    ].join("\n");
  });

  return [
    "Use ONLY the knowledge base passages below when stating product/policy facts.",
    "If the passages are insufficient, say so clearly.",
    "Never invent source names or source_ids.",
    "When a passage supports your answer, include its source_id in the citations array.",
    "Respond as JSON: {\"answer\":\"...\",\"citations\":[\"source_id\",...]}",
    "",
    "PASSAGES:",
    ...blocks,
  ].join("\n");
}

export function parseGroundedResponse(
  raw: string,
  allowedDocs: Map<string, StoredDocument>,
): GroundedAnswer {
  const fallback = stripJsonFence(raw).trim();
  try {
    const parsed = JSON.parse(extractJsonObject(fallback)) as {
      answer?: string;
      citations?: unknown;
    };
    const answer =
      typeof parsed.answer === "string" && parsed.answer.trim()
        ? parsed.answer.trim()
        : fallback;
    const ids = Array.isArray(parsed.citations) ? parsed.citations : [];
    const citations: StoredDocument[] = [];
    for (const id of ids) {
      if (typeof id !== "string") continue;
      const doc = allowedDocs.get(id);
      if (doc && !citations.some((c) => c.id === doc.id)) citations.push(doc);
    }
    return { answer, citations };
  } catch {
    return { answer: fallback || "I could not format a grounded answer.", citations: [] };
  }
}

function stripJsonFence(text: string): string {
  return text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "");
}

function extractJsonObject(text: string): string {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start >= 0 && end > start) return text.slice(start, end + 1);
  return text;
}
