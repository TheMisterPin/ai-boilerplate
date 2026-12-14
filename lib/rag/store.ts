import "server-only";

import { LIMITS } from "@/lib/security/limits";
import { chunkText } from "./chunk";
import { extractText } from "./extract";
import { Bm25Retriever } from "./bm25";
import type { Retriever, StoredDocument } from "./types";

interface SessionStore {
  documents: Map<string, StoredDocument>;
  retriever: Retriever;
  updatedAt: number;
}

const globalForStore = globalThis as unknown as {
  __resolveSessionStores?: Map<string, SessionStore>;
};

const stores =
  globalForStore.__resolveSessionStores ??
  (globalForStore.__resolveSessionStores = new Map());

function touch(sessionId: string): SessionStore {
  prune();
  let store = stores.get(sessionId);
  if (!store) {
    store = {
      documents: new Map(),
      retriever: new Bm25Retriever(),
      updatedAt: Date.now(),
    };
    stores.set(sessionId, store);
  }
  store.updatedAt = Date.now();
  return store;
}

function prune() {
  const now = Date.now();
  for (const [id, store] of stores) {
    if (now - store.updatedAt > LIMITS.sessionTtlMs) stores.delete(id);
  }
}

export function listDocuments(sessionId: string): StoredDocument[] {
  const store = touch(sessionId);
  return [...store.documents.values()].sort((a, b) => b.createdAt - a.createdAt);
}

export function getDocument(
  sessionId: string,
  id: string,
): StoredDocument | undefined {
  return touch(sessionId).documents.get(id);
}

export function deleteDocument(sessionId: string, id: string): boolean {
  const store = touch(sessionId);
  const existed = store.documents.delete(id);
  if (existed) store.retriever.removeDocument(id);
  return existed;
}

export async function ingestDocument(
  sessionId: string,
  input: {
    id?: string;
    name: string;
    bytes: ArrayBuffer;
    mimeType?: string;
  },
): Promise<StoredDocument> {
  const store = touch(sessionId);
  if (
    !input.id &&
    store.documents.size >= LIMITS.maxDocsPerSession
  ) {
    throw new Error(
      `Session document limit reached (${LIMITS.maxDocsPerSession}). Delete a document first.`,
    );
  }

  const id = input.id ?? crypto.randomUUID();
  const now = Date.now();
  const existing = store.documents.get(id);
  const doc: StoredDocument = {
    id,
    name: input.name,
    size: `${Math.ceil(input.bytes.byteLength / 1024)} KB`,
    date:
      existing?.date ??
      new Date().toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      }),
    status: "Processing",
    mimeType: input.mimeType || "application/octet-stream",
    body: "",
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  store.documents.set(id, doc);
  store.retriever.removeDocument(id);

  const extracted = await extractText(input.name, input.bytes, input.mimeType);
  if (!extracted.ok) {
    doc.status = "Failed";
    doc.error = extracted.error;
    doc.body = "";
    doc.updatedAt = Date.now();
    store.documents.set(id, doc);
    return doc;
  }

  const chunks = chunkText(
    id,
    input.name,
    extracted.text,
    900,
    120,
    LIMITS.maxChunksPerDoc,
  );
  store.retriever.index(chunks);
  doc.status = "Indexed";
  doc.body = extracted.text.slice(0, 20_000);
  doc.mimeType = extracted.mimeType;
  doc.error = undefined;
  doc.updatedAt = Date.now();
  store.documents.set(id, doc);
  return doc;
}

export function seedDocuments(
  sessionId: string,
  seeds: { id: string; name: string; body: string; size: string; date: string }[],
) {
  const store = touch(sessionId);
  for (const seed of seeds) {
    if (store.documents.has(seed.id)) continue;
    const doc: StoredDocument = {
      id: seed.id,
      name: seed.name,
      size: seed.size,
      date: seed.date,
      status: "Indexed",
      mimeType: "text/plain",
      body: seed.body,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    store.documents.set(seed.id, doc);
    store.retriever.index(
      chunkText(seed.id, seed.name, seed.body, 900, 120, LIMITS.maxChunksPerDoc),
    );
  }
}

export function retrieve(
  sessionId: string,
  query: string,
  topK = LIMITS.maxRetrievalChunks,
) {
  return touch(sessionId).retriever.search(query, topK);
}

/**
 * Limits (documented for ops):
 * - Store is in-process memory (survives warm serverless instances via globalThis).
 * - Cold starts / multi-region routing can empty the store; clients should re-seed or re-upload.
 * - TTL: SESSION_TTL_MS (default 1h).
 */
