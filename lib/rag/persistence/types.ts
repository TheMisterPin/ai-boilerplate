import type { Chunk, StoredDocument } from "../types";

export interface SessionPersistence {
  readonly kind: "memory" | "supabase";
  listDocuments(sessionId: string): Promise<StoredDocument[]>;
  getDocument(
    sessionId: string,
    id: string,
  ): Promise<StoredDocument | undefined>;
  upsertDocument(
    sessionId: string,
    doc: StoredDocument,
    chunks: Chunk[],
  ): Promise<void>;
  deleteDocument(sessionId: string, id: string): Promise<boolean>;
  listChunks(sessionId: string): Promise<Chunk[]>;
  touchSession(sessionId: string): Promise<void>;
}
