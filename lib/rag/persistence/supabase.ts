import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { LIMITS } from "@/lib/security/limits";
import type { Chunk, StoredDocument } from "../types";
import type { SessionPersistence } from "./types";

type DocRow = {
  session_id: string;
  id: string;
  name: string;
  size: string;
  date: string;
  status: StoredDocument["status"];
  mime_type: string;
  body: string;
  error: string | null;
  created_at: number;
  updated_at: number;
  expires_at: string;
};

type ChunkRow = {
  session_id: string;
  id: string;
  document_id: string;
  document_name: string;
  chunk_index: number;
  text: string;
  expires_at: string;
};

function expiresAtIso(fromMs = Date.now()): string {
  return new Date(fromMs + LIMITS.sessionTtlMs).toISOString();
}

function rowToDoc(row: DocRow): StoredDocument {
  return {
    id: row.id,
    name: row.name,
    size: row.size,
    date: row.date,
    status: row.status,
    mimeType: row.mime_type,
    body: row.body,
    error: row.error ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function createSupabasePersistence(
  url: string,
  serviceRoleKey: string,
): SessionPersistence {
  const client: SupabaseClient = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  async function purgeExpired(sessionId?: string) {
    const now = new Date().toISOString();
    let docs = client.from("resolve_documents").delete().lt("expires_at", now);
    let chunks = client.from("resolve_chunks").delete().lt("expires_at", now);
    if (sessionId) {
      // also no-op scoped; global expiry is enough
      void sessionId;
    }
    await Promise.all([docs, chunks]);
  }

  return {
    kind: "supabase",
    async listDocuments(sessionId) {
      await purgeExpired();
      const { data, error } = await client
        .from("resolve_documents")
        .select("*")
        .eq("session_id", sessionId)
        .gt("expires_at", new Date().toISOString())
        .order("created_at", { ascending: false });
      if (error) throw new Error(`Supabase listDocuments: ${error.message}`);
      return ((data as DocRow[]) ?? []).map(rowToDoc);
    },
    async getDocument(sessionId, id) {
      const { data, error } = await client
        .from("resolve_documents")
        .select("*")
        .eq("session_id", sessionId)
        .eq("id", id)
        .gt("expires_at", new Date().toISOString())
        .maybeSingle();
      if (error) throw new Error(`Supabase getDocument: ${error.message}`);
      return data ? rowToDoc(data as DocRow) : undefined;
    },
    async upsertDocument(sessionId, doc, chunks) {
      const expires = expiresAtIso();
      const docRow: DocRow = {
        session_id: sessionId,
        id: doc.id,
        name: doc.name,
        size: doc.size,
        date: doc.date,
        status: doc.status,
        mime_type: doc.mimeType,
        body: doc.body,
        error: doc.error ?? null,
        created_at: doc.createdAt,
        updated_at: doc.updatedAt,
        expires_at: expires,
      };
      const { error: docError } = await client
        .from("resolve_documents")
        .upsert(docRow);
      if (docError) throw new Error(`Supabase upsertDocument: ${docError.message}`);

      await client
        .from("resolve_chunks")
        .delete()
        .eq("session_id", sessionId)
        .eq("document_id", doc.id);

      if (chunks.length) {
        const chunkRows: ChunkRow[] = chunks.map((c) => ({
          session_id: sessionId,
          id: c.id,
          document_id: c.documentId,
          document_name: c.documentName,
          chunk_index: c.index,
          text: c.text,
          expires_at: expires,
        }));
        const { error: chunkError } = await client
          .from("resolve_chunks")
          .upsert(chunkRows);
        if (chunkError) {
          throw new Error(`Supabase upsert chunks: ${chunkError.message}`);
        }
      }
    },
    async deleteDocument(sessionId, id) {
      const { data, error } = await client
        .from("resolve_documents")
        .delete()
        .eq("session_id", sessionId)
        .eq("id", id)
        .select("id");
      if (error) throw new Error(`Supabase deleteDocument: ${error.message}`);
      await client
        .from("resolve_chunks")
        .delete()
        .eq("session_id", sessionId)
        .eq("document_id", id);
      return Boolean(data?.length);
    },
    async listChunks(sessionId) {
      const { data, error } = await client
        .from("resolve_chunks")
        .select("*")
        .eq("session_id", sessionId)
        .gt("expires_at", new Date().toISOString())
        .order("chunk_index", { ascending: true });
      if (error) throw new Error(`Supabase listChunks: ${error.message}`);
      return ((data as ChunkRow[]) ?? []).map((row) => ({
        id: row.id,
        documentId: row.document_id,
        documentName: row.document_name,
        index: row.chunk_index,
        text: row.text,
      }));
    },
    async touchSession(sessionId) {
      const expires = expiresAtIso();
      await Promise.all([
        client
          .from("resolve_documents")
          .update({ expires_at: expires })
          .eq("session_id", sessionId),
        client
          .from("resolve_chunks")
          .update({ expires_at: expires })
          .eq("session_id", sessionId),
      ]);
    },
  };
}

export function supabaseConfigured(): boolean {
  return Boolean(
    process.env.SUPABASE_URL?.trim() &&
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim(),
  );
}
