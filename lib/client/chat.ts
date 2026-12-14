import type { Turn } from "@/lib/demo";
import type { Preferences } from "@/lib/demo";

export interface StreamChatHandlers {
  onDelta: (text: string) => void;
  onCitation: (source: NonNullable<Turn["source"]>) => void;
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
  const messages = [
    ...history
      .filter((t) => t.text)
      .map((t) => ({
        role: t.user ? ("user" as const) : ("assistant" as const),
        content: t.text,
      })),
    { role: "user" as const, content: question },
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
          citations?: { id: string; name: string; body: string }[];
        };
        if (event.type === "delta" && event.text) {
          assembled += event.text;
          handlers.onDelta(assembled);
        } else if (event.type === "meta" && event.citations?.length) {
          const first = event.citations[0];
          handlers.onCitation({
            id: hashId(first.id),
            name: first.name,
            size: "",
            date: "",
            status: "Indexed",
            body: first.body,
          });
        } else if (event.type === "error") {
          handlers.onError(
            event.error?.message || "The model request failed.",
          );
        } else if (event.type === "end" || event.type === "done") {
          handlers.onDone();
        }
      } catch {
        // ignore malformed events
      }
    }
  }
  handlers.onDone();
}

function hashId(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return Math.abs(h);
}
