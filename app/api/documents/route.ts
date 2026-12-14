import { LIMITS } from "@/lib/security/limits";
import {
  deleteDocument,
  ingestDocument,
  listDocuments,
  seedDocuments,
} from "@/lib/rag/store";
import { clientKey, rateLimit } from "@/lib/security/rate-limit";
import {
  readSessionIdFromRequest,
  sessionCookieHeader,
} from "@/lib/session";
import { documents as seedDocs } from "@/lib/demo";
import { randomUUID } from "node:crypto";

export const runtime = "nodejs";
export const maxDuration = 60;

function ensureSession(request: Request) {
  const existing = readSessionIdFromRequest(request);
  const sessionId = existing ?? randomUUID();
  return { sessionId, setCookie: !existing };
}

function headers(setCookie: boolean, sessionId: string): HeadersInit {
  return setCookie ? { "Set-Cookie": sessionCookieHeader(sessionId) } : {};
}

/** List documents; seeds Forma demo corpus once per empty session. */
export async function GET(request: Request) {
  const { sessionId, setCookie } = ensureSession(request);
  const url = new URL(request.url);
  if (url.searchParams.get("seed") === "1") {
    seedDocuments(
      sessionId,
      seedDocs.map((d) => ({
        id: `seed-${d.id}`,
        name: d.name,
        body: d.body,
        size: d.size,
        date: d.date,
      })),
    );
  }
  return Response.json(
    { documents: listDocuments(sessionId) },
    { headers: headers(setCookie, sessionId) },
  );
}

/** Upload / reprocess a document (multipart). */
export async function POST(request: Request) {
  const { sessionId, setCookie } = ensureSession(request);
  const limited = rateLimit(`docs:${clientKey(request, sessionId)}`, 30);
  if (!limited.ok) {
    return Response.json(
      { error: { code: "rate_limited", message: "Too many uploads." } },
      { status: 429, headers: headers(setCookie, sessionId) },
    );
  }

  const contentType = request.headers.get("content-type") || "";
  if (!contentType.includes("multipart/form-data")) {
    return Response.json(
      { error: { code: "invalid_request", message: "Expected multipart form data." } },
      { status: 400, headers: headers(setCookie, sessionId) },
    );
  }

  const form = await request.formData();
  const file = form.get("file");
  const id = String(form.get("id") || "") || undefined;
  if (!(file instanceof File)) {
    return Response.json(
      { error: { code: "invalid_request", message: "Missing file." } },
      { status: 400, headers: headers(setCookie, sessionId) },
    );
  }
  if (file.size > LIMITS.maxUploadBytes) {
    return Response.json(
      {
        error: {
          code: "invalid_request",
          message: `File exceeds ${Math.round(LIMITS.maxUploadBytes / 1024 / 1024)} MB.`,
        },
      },
      { status: 400, headers: headers(setCookie, sessionId) },
    );
  }

  try {
    const bytes = await file.arrayBuffer();
    const doc = await ingestDocument(sessionId, {
      id,
      name: file.name,
      bytes,
      mimeType: file.type,
    });
    return Response.json(
      { document: doc },
      { headers: headers(setCookie, sessionId) },
    );
  } catch (error) {
    return Response.json(
      {
        error: {
          code: "invalid_request",
          message: error instanceof Error ? error.message : "Ingest failed.",
        },
      },
      { status: 400, headers: headers(setCookie, sessionId) },
    );
  }
}

export async function DELETE(request: Request) {
  const { sessionId, setCookie } = ensureSession(request);
  const url = new URL(request.url);
  const id = url.searchParams.get("id");
  if (!id) {
    return Response.json(
      { error: { code: "invalid_request", message: "Missing id." } },
      { status: 400, headers: headers(setCookie, sessionId) },
    );
  }
  const ok = deleteDocument(sessionId, id);
  return Response.json(
    { ok },
    { status: ok ? 200 : 404, headers: headers(setCookie, sessionId) },
  );
}
