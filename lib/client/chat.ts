import type { Turn, Preferences, DocumentRecord } from "@/lib/demo";
import { trimConversationForClient } from "@/lib/security/limits";

export interface StreamChatHandlers {
  onDelta: (text: string) => void;
  onCitations: (sources: DocumentRecord[], meta: {
    grounded: boolean;
    structured: boolean;
    unsupported: boolean;
  }) => void;
  onError: (message: string) => void;
  onDone: () => void;
}

export async function streamChat(
  question: string,
  history: Turn[],
  prefs: Preferences,
  signal: AbortSignal,
  handlers: StreamChatHandlers,
) {
  const trimmedHistory = trimConversationForClient(history);
  const messages = [
    ...trimmedHistory.map((t) => ({
      role: t.user ? ("user" as const) : ("assistant" as const),
      content: t.text,
    })),
    { role: "user" as const, content: question.slice(0, 8_000) },
  ];

  const res = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      messages,
      provider: prefs.provider,
      model: prefs.model,
      temperature: prefs.temperature,
      systemPrompt: prefs.prompt,
      personality: prefs.personality,
      knowledge: prefs.knowledge,
      transfer: prefs.transfer,
      assistantName: prefs.name,
    }),
    signal,
  });

  if (!res.ok || !res.body) {
    let message = `Chat request failed (${res.status}).`;
    try {
      const body = await res.json();
      message = body?.error?.message || message;
    } catch {
      // ignore
    }
    handlers.onError(message);
    return;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let assembled = "";
  let doneCalled = false;
  const finish = () => {
    if (doneCalled) return;
    doneCalled = true;
    handlers.onDone();
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const chunks = buffer.split("\n\n");
    buffer = chunks.pop() ?? "";
    for (const chunk of chunks) {
      const line = chunk
        .split("\n")
        .map((l) => l.trim())
        .find((l) => l.startsWith("data:"));
      if (!line) continue;
      const data = line.slice(5).trim();
      if (!data) continue;
      try {
        const event = JSON.parse(data) as {
          type: string;
          text?: string;
          error?: { message?: string };
          grounded?: boolean;
          structured?: boolean;
          unsupported?: boolean;
          citations?: { id: string; name: string; body: string }[];
        };
        if (event.type === "delta" && event.text) {
          assembled += event.text;
          handlers.onDelta(assembled);
        } else if (event.type === "meta") {
          const sources = (event.citations ?? []).map((c) => ({
            id: hashId(c.id),
            serverId: c.id,
            name: c.name,
            size: "",
            date: "",
            status: "Indexed" as const,
            body: c.body,
          }));
          handlers.onCitations(sources, {
            grounded: Boolean(event.grounded),
            structured: event.structured !== false,
            unsupported: Boolean(event.unsupported),
          });
        } else if (event.type === "error") {
          handlers.onError(
            event.error?.message || "The model request failed.",
          );
        } else if (event.type === "end" || event.type === "done") {
          finish();
        }
      } catch {
        // ignore malformed events
      }
    }
  }
  finish();
}

function hashId(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return Math.abs(h);
}
