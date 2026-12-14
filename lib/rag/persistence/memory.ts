import { LIMITS } from "@/lib/security/limits";
import type { Chunk, StoredDocument } from "../types";
import type { SessionPersistence } from "./types";

interface MemorySession {
  documents: Map<string, StoredDocument>;
  chunks: Chunk[];
  updatedAt: number;
}

const globalForStore = globalThis as unknown as {
  __resolveMemorySessions?: Map<string, MemorySession>;
};

const sessions =
  globalForStore.__resolveMemorySessions ??
  (globalForStore.__resolveMemorySessions = new Map());

function prune() {
  const now = Date.now();
  for (const [id, session] of sessions) {
    if (now - session.updatedAt > LIMITS.sessionTtlMs) sessions.delete(id);
  }
}

function touch(sessionId: string): MemorySession {
  prune();
  let session = sessions.get(sessionId);
  if (!session) {
    session = {
      documents: new Map(),
      chunks: [],
      updatedAt: Date.now(),
    };
    sessions.set(sessionId, session);
  }
  session.updatedAt = Date.now();
  return session;
}

export function createMemoryPersistence(): SessionPersistence {
  return {
    kind: "memory",
    async listDocuments(sessionId) {
      const session = touch(sessionId);
      return [...session.documents.values()].sort(
        (a, b) => b.createdAt - a.createdAt,
      );
    },
    async getDocument(sessionId, id) {
      return touch(sessionId).documents.get(id);
    },
    async upsertDocument(sessionId, doc, chunks) {
      const session = touch(sessionId);
      session.documents.set(doc.id, doc);
      session.chunks = [
        ...session.chunks.filter((c) => c.documentId !== doc.id),
        ...chunks,
      ];
    },
    async deleteDocument(sessionId, id) {
      const session = touch(sessionId);
      const existed = session.documents.delete(id);
      if (existed) {
        session.chunks = session.chunks.filter((c) => c.documentId !== id);
      }
      return existed;
    },
    async listChunks(sessionId) {
      return [...touch(sessionId).chunks];
    },
    async touchSession(sessionId) {
      touch(sessionId);
    },
  };
}
