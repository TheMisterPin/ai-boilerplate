import type { Chunk } from "./types";

const DEFAULT_SIZE = 900;
const DEFAULT_OVERLAP = 120;

export function chunkText(
  documentId: string,
  documentName: string,
  text: string,
  size = DEFAULT_SIZE,
  overlap = DEFAULT_OVERLAP,
  maxChunks = 80,
): Chunk[] {
  const cleaned = text.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (!cleaned) return [];

  const chunks: Chunk[] = [];
  let start = 0;
  let index = 0;
  while (start < cleaned.length && chunks.length < maxChunks) {
    let end = Math.min(start + size, cleaned.length);
    if (end < cleaned.length) {
      const slice = cleaned.slice(start, end);
      const breakAt = Math.max(
        slice.lastIndexOf("\n\n"),
        slice.lastIndexOf(". "),
        slice.lastIndexOf(" "),
      );
      if (breakAt > size * 0.4) end = start + breakAt + 1;
    }
    const part = cleaned.slice(start, end).trim();
    if (part) {
      chunks.push({
        id: `${documentId}:${index}`,
        documentId,
        documentName,
        index,
        text: part,
      });
      index += 1;
    }
    if (end >= cleaned.length) break;
    start = Math.max(0, end - overlap);
  }
  return chunks;
}
