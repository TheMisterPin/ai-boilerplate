import type { DocumentRecord } from "@/lib/demo";

interface ApiDocument {
  id: string;
  name: string;
  size: string;
  date: string;
  status: DocumentRecord["status"];
  body: string;
  error?: string;
}

function toRecord(doc: ApiDocument, file?: File): DocumentRecord {
  return {
    id: stableNumericId(doc.id),
    serverId: doc.id,
    name: doc.name,
    size: doc.size,
    date: doc.date,
    status: doc.status,
    body: doc.body,
    error: doc.error,
    file,
  };
}

function stableNumericId(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return Math.abs(h) || 1;
}

export async function fetchDocuments(_seed = false): Promise<DocumentRecord[]> {
  void _seed;
  // GET /api/documents always idempotently ensures the default knowledge base.
  const res = await fetch("/api/documents");
  if (!res.ok) throw new Error("Failed to load documents.");
  const data = (await res.json()) as { documents: ApiDocument[] };
  return data.documents.map((d) => toRecord(d));
}

export async function uploadDocument(
  file: File,
  id?: string,
): Promise<DocumentRecord> {
  const form = new FormData();
  form.set("file", file);
  if (id) form.set("id", id);
  const res = await fetch("/api/documents", { method: "POST", body: form });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message || "Upload failed.");
  }
  return toRecord(data.document as ApiDocument, file);
}

export async function removeDocument(serverId: string): Promise<void> {
  const res = await fetch(
    `/api/documents?id=${encodeURIComponent(serverId)}`,
    { method: "DELETE" },
  );
  if (!res.ok) throw new Error("Delete failed.");
}
