import type { RetrievalHit, StoredDocument } from "./types";

export interface GroundedAnswer {
  answer: string;
  /** Only citation IDs that exist in retrieved hits / documents. */
  citations: StoredDocument[];
  /** True only when structured JSON parsed and at least one allowlisted citation exists. */
  grounded: boolean;
  /** True when the model returned parseable JSON with an answer field. */
  structured: boolean;
  /** True when the knowledge base could not support an answer. */
  unsupported: boolean;
}

/**
 * Build a system addendum with numbered sources.
 * Models may only cite source ids from this list — never invent others.
 */
export function buildKnowledgePrompt(hits: RetrievalHit[]): string {
  if (!hits.length) {
    return [
      "Knowledge base mode is ON, but no relevant indexed passages were found for this question.",
      'Respond as JSON: {"answer":"...","citations":[],"unsupported":true}.',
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
    "If the passages are insufficient, say so clearly and set unsupported=true with citations=[].",
    "Never invent source names or source_ids.",
    "When a passage supports your answer, include its source_id in the citations array.",
    'Respond as JSON: {"answer":"...","citations":["source_id",...],"unsupported":false}',
    "",
    "PASSAGES:",
    ...blocks,
  ].join("\n");
}

export function parseGroundedResponse(
  raw: string,
  allowedDocs: Map<string, StoredDocument>,
  hadRetrievalHits: boolean,
): GroundedAnswer {
  const fallback = stripJsonFence(raw).trim();
  try {
    const parsed = JSON.parse(extractJsonObject(fallback)) as {
      answer?: string;
      citations?: unknown;
      unsupported?: unknown;
    };
    if (typeof parsed.answer !== "string" || !parsed.answer.trim()) {
      return {
        answer:
          "The model returned an invalid structured response. Please try again.",
        citations: [],
        grounded: false,
        structured: false,
        unsupported: true,
      };
    }
    const ids = Array.isArray(parsed.citations) ? parsed.citations : [];
    const citations: StoredDocument[] = [];
    for (const id of ids) {
      if (typeof id !== "string") continue;
      const doc = allowedDocs.get(id);
      if (doc && !citations.some((c) => c.id === doc.id)) citations.push(doc);
    }
    const unsupported =
      parsed.unsupported === true ||
      (!hadRetrievalHits && citations.length === 0);
    return {
      answer: parsed.answer.trim(),
      citations,
      grounded: citations.length > 0,
      structured: true,
      unsupported,
    };
  } catch {
    return {
      answer:
        fallback ||
        "The model returned an invalid structured response. Please try again.",
      citations: [],
      grounded: false,
      structured: false,
      unsupported: true,
    };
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
