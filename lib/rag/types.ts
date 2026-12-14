/** Retrieval abstraction — BM25 today; embeddings / pgvector later. */

export type DocStatus = "Indexed" | "Processing" | "Uploading" | "Failed";

export interface StoredDocument {
  id: string;
  name: string;
  size: string;
  date: string;
  status: DocStatus;
  mimeType: string;
  /** Full extracted text (truncated for very large docs). */
  body: string;
  error?: string;
  createdAt: number;
  updatedAt: number;
}

export interface Chunk {
  id: string;
  documentId: string;
  documentName: string;
  index: number;
  text: string;
}

export interface RetrievalHit {
  chunk: Chunk;
  score: number;
}

export interface Retriever {
  index(chunks: Chunk[]): void;
  removeDocument(documentId: string): void;
  search(query: string, topK: number): RetrievalHit[];
  clear(): void;
}
