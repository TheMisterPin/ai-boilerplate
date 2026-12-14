import "server-only";

import { documents as seedDocs } from "@/lib/demo";
import { LIMITS } from "@/lib/security/limits";
import { Bm25Retriever } from "./bm25";
import { chunkText } from "./chunk";
import { extractText } from "./extract";
import { getPersistence } from "./persistence";
import type { RetrievalHit, StoredDocument } from "./types";

/** Idempotent Forma demo corpus seed for a visitor session. */
export async function ensureDefaultKnowledge(
  sessionId: string,
): Promise<StoredDocument[]> {
  const persistence = getPersistence();
  const existing = await persistence.listDocuments(sessionId);
  const seeds = seedDocs.map((d) => ({
    id: `seed-${d.id}`,
    name: d.name,
    body: d.body,
    size: d.size,
    date: d.date,
  }));

  const missing = seeds.filter((s) => !existing.some((d) => d.id === s.id));
  for (const seed of missing) {
    const now = Date.now();
    const doc: StoredDocument = {
      id: seed.id,
      name: seed.name,
      size: seed.size,
      date: seed.date,
      status: "Indexed",
      mimeType: "text/plain",
      body: seed.body,
      createdAt: now,
      updatedAt: now,
    };
    const chunks = chunkText(
      seed.id,
      seed.name,
      seed.body,
      900,
      120,
      LIMITS.maxChunksPerDoc,
    );
    await persistence.upsertDocument(sessionId, doc, chunks);
  }

  await persistence.touchSession(sessionId);
  return persistence.listDocuments(sessionId);
}

export async function listDocuments(
  sessionId: string,
): Promise<StoredDocument[]> {
  return getPersistence().listDocuments(sessionId);
}

export async function getDocument(
  sessionId: string,
  id: string,
): Promise<StoredDocument | undefined> {
  return getPersistence().getDocument(sessionId, id);
}

export async function deleteDocument(
  sessionId: string,
  id: string,
): Promise<boolean> {
  return getPersistence().deleteDocument(sessionId, id);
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
  if (input.bytes.byteLength > LIMITS.maxUploadBytes) {
    throw new Error(
      `File exceeds ${Math.round(LIMITS.maxUploadBytes / 1024 / 1024)} MB limit.`,
    );
  }

  const persistence = getPersistence();
  const docs = await persistence.listDocuments(sessionId);
  const existing = input.id
    ? docs.find((d) => d.id === input.id)
    : undefined;

  // New documents (including attacker-supplied unknown IDs) count toward the cap.
  if (!existing && docs.length >= LIMITS.maxDocsPerSession) {
    throw new Error(
      `Session document limit reached (${LIMITS.maxDocsPerSession}). Delete a document first.`,
    );
  }

  // Unknown IDs still count as new documents (cannot bypass the session cap).
  const id = existing?.id ?? input.id ?? crypto.randomUUID();
  const now = Date.now();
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
  await persistence.upsertDocument(sessionId, doc, []);

  const extracted = await extractText(input.name, input.bytes, input.mimeType);
  if (!extracted.ok) {
    doc.status = "Failed";
    doc.error = extracted.error;
    doc.body = "";
    doc.updatedAt = Date.now();
    await persistence.upsertDocument(sessionId, doc, []);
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
  doc.status = "Indexed";
  doc.body = extracted.text.slice(0, 20_000);
  doc.mimeType = extracted.mimeType;
  doc.error = undefined;
  doc.updatedAt = Date.now();
  await persistence.upsertDocument(sessionId, doc, chunks);
  return doc;
}

/** @deprecated Prefer ensureDefaultKnowledge — kept for route compatibility. */
export async function seedDocuments(
  sessionId: string,
  _seeds?: { id: string; name: string; body: string; size: string; date: string }[],
) {
  void _seeds;
  await ensureDefaultKnowledge(sessionId);
}

export async function retrieve(
  sessionId: string,
  query: string,
  topK = LIMITS.maxRetrievalChunks,
): Promise<RetrievalHit[]> {
  const persistence = getPersistence();
  await persistence.touchSession(sessionId);
  const chunks = await persistence.listChunks(sessionId);
  const retriever = new Bm25Retriever();
  retriever.index(chunks);
  return retriever.search(query, topK);
}
