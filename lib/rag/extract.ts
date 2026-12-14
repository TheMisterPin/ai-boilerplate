import { LIMITS } from "@/lib/security/limits";

export type ExtractResult =
  | { ok: true; text: string; mimeType: string }
  | { ok: false; error: string };

export function detectKind(
  name: string,
  mimeType?: string,
): "pdf" | "text" | "unknown" {
  const lower = name.toLowerCase();
  if (lower.endsWith(".pdf") || mimeType === "application/pdf") return "pdf";
  if (
    lower.endsWith(".txt") ||
    lower.endsWith(".md") ||
    lower.endsWith(".markdown") ||
    mimeType?.startsWith("text/")
  ) {
    return "text";
  }
  return "unknown";
}

export async function extractText(
  name: string,
  bytes: ArrayBuffer,
  mimeType?: string,
): Promise<ExtractResult> {
  if (bytes.byteLength === 0) {
    return { ok: false, error: "Empty file." };
  }
  if (bytes.byteLength > LIMITS.maxUploadBytes) {
    return {
      ok: false,
      error: `File exceeds ${Math.round(LIMITS.maxUploadBytes / 1024 / 1024)} MB limit.`,
    };
  }

  const kind = detectKind(name, mimeType);
  if (kind === "unknown") {
    return {
      ok: false,
      error: "Unsupported file type. Use PDF, TXT, or Markdown.",
    };
  }

  try {
    if (kind === "text") {
      const text = new TextDecoder("utf-8", { fatal: false })
        .decode(bytes)
        .slice(0, 200_000);
      if (!text.trim()) return { ok: false, error: "No readable text found." };
      return { ok: true, text, mimeType: mimeType || "text/plain" };
    }

    const { PDFParse } = await import("pdf-parse");
    const parser = new PDFParse({ data: Buffer.from(bytes) });
    try {
      const result = await parser.getText();
      const text = (result.text || "")
        .replace(/\u0000/g, "")
        .trim()
        .slice(0, 200_000);
      if (!text) {
        return {
          ok: false,
          error: "No extractable text in PDF (it may be scanned/image-only).",
        };
      }
      return { ok: true, text, mimeType: "application/pdf" };
    } finally {
      await parser.destroy().catch(() => undefined);
    }
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? `Failed to extract text: ${error.message}`
          : "Failed to extract text.",
    };
  }
}
