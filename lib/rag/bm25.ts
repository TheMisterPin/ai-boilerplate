import type { Chunk, RetrievalHit, Retriever } from "./types";

const STOP = new Set([
  "a",
  "an",
  "the",
  "and",
  "or",
  "to",
  "of",
  "in",
  "on",
  "for",
  "is",
  "are",
  "be",
  "as",
  "at",
  "by",
  "with",
  "from",
  "that",
  "this",
  "it",
  "you",
  "your",
  "we",
  "our",
  "i",
  "me",
  "my",
]);

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1 && !STOP.has(t));
}

/** Lightweight BM25 suitable for small demo corpora. */
export class Bm25Retriever implements Retriever {
  private chunks: Chunk[] = [];
  private docsTokens: string[][] = [];
  private df = new Map<string, number>();
  private avgDl = 0;
  private readonly k1 = 1.5;
  private readonly b = 0.75;

  index(chunks: Chunk[]): void {
    const keep = this.chunks.filter(
      (c) => !chunks.some((n) => n.documentId === c.documentId),
    );
    this.chunks = [...keep, ...chunks];
    this.rebuild();
  }

  removeDocument(documentId: string): void {
    this.chunks = this.chunks.filter((c) => c.documentId !== documentId);
    this.rebuild();
  }

  clear(): void {
    this.chunks = [];
    this.rebuild();
  }

  search(query: string, topK: number): RetrievalHit[] {
    const qTerms = tokenize(query);
    if (!qTerms.length || !this.chunks.length) return [];
    const N = this.chunks.length;
    const scores = this.chunks.map((chunk, i) => {
      const tokens = this.docsTokens[i];
      const tf = new Map<string, number>();
      for (const t of tokens) tf.set(t, (tf.get(t) ?? 0) + 1);
      const dl = tokens.length || 1;
      let score = 0;
      for (const term of qTerms) {
        const f = tf.get(term) ?? 0;
        if (!f) continue;
        const n = this.df.get(term) ?? 0;
        const idf = Math.log(1 + (N - n + 0.5) / (n + 0.5));
        const denom = f + this.k1 * (1 - this.b + this.b * (dl / this.avgDl));
        score += idf * ((f * (this.k1 + 1)) / denom);
      }
      return { chunk, score };
    });
    return scores
      .filter((h) => h.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);
  }

  private rebuild() {
    this.docsTokens = this.chunks.map((c) => tokenize(c.text));
    this.df = new Map();
    let total = 0;
    for (const tokens of this.docsTokens) {
      total += tokens.length;
      for (const term of new Set(tokens)) {
        this.df.set(term, (this.df.get(term) ?? 0) + 1);
      }
    }
    this.avgDl = this.docsTokens.length ? total / this.docsTokens.length : 1;
  }
}
