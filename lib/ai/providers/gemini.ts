import { AiError, normalizeProviderError } from "../errors";
import { getProviderApiKey } from "../env";
import { LIMITS } from "@/lib/security/limits";
import type {
  AiProvider,
  ChatMessage,
  CompletionRequest,
  CompletionResult,
  StreamEvent,
  UsageStats,
} from "../types";

const BASE = "https://generativelanguage.googleapis.com/v1beta";

function toGeminiContents(messages: ChatMessage[]) {
  const system: string[] = [];
  const contents: { role: string; parts: { text: string }[] }[] = [];

  for (const m of messages) {
    if (m.role === "system") {
      system.push(m.content);
      continue;
    }
    contents.push({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    });
  }
  return { system: system.join("\n\n"), contents };
}

function usageFrom(raw: unknown): UsageStats | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const u = raw as Record<string, number>;
  return {
    promptTokens: u.promptTokenCount,
    completionTokens: u.candidatesTokenCount,
    totalTokens: u.totalTokenCount,
  };
}

export function createGeminiProvider(): AiProvider {
  return {
    id: "gemini",
    async complete(req) {
      const apiKey = getProviderApiKey("gemini");
      if (!apiKey) {
        throw new AiError({
          code: "missing_credentials",
          message:
            "Server is missing GOOGLE_GENERATIVE_AI_API_KEY for Gemini.",
          provider: "gemini",
        });
      }

      const { system, contents } = toGeminiContents(req.messages);
      const controller = new AbortController();
      const timeout = setTimeout(
        () => controller.abort(),
        LIMITS.requestTimeoutMs,
      );
      const onAbort = () => controller.abort();
      req.signal?.addEventListener("abort", onAbort);

      try {
        const url = `${BASE}/models/${encodeURIComponent(req.model)}:generateContent?key=${apiKey}`;
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            contents,
            systemInstruction: system
              ? { parts: [{ text: system }] }
              : undefined,
            generationConfig: {
              temperature: req.temperature ?? 0.4,
              maxOutputTokens: Math.min(
                req.maxTokens ?? LIMITS.maxOutputTokens,
                LIMITS.maxOutputTokens,
              ),
              topP: req.topP,
              responseMimeType: req.json ? "application/json" : "text/plain",
            },
          }),
        });
        if (!res.ok) {
          throw normalizeProviderError("gemini", res.status, await res.text());
        }
        const json = (await res.json()) as {
          candidates?: {
            content?: { parts?: { text?: string }[] };
            finishReason?: string;
          }[];
          usageMetadata?: unknown;
        };
        const content =
          json.candidates?.[0]?.content?.parts
            ?.map((p) => p.text ?? "")
            .join("") ?? "";
        return {
          content,
          model: req.model,
          provider: "gemini",
          usage: usageFrom(json.usageMetadata),
          finishReason: json.candidates?.[0]?.finishReason,
        } satisfies CompletionResult;
      } finally {
        clearTimeout(timeout);
        req.signal?.removeEventListener("abort", onAbort);
      }
    },

    async *stream(req): AsyncGenerator<StreamEvent> {
      const apiKey = getProviderApiKey("gemini");
      if (!apiKey) {
        throw new AiError({
          code: "missing_credentials",
          message:
            "Server is missing GOOGLE_GENERATIVE_AI_API_KEY for Gemini.",
          provider: "gemini",
        });
      }

      const { system, contents } = toGeminiContents(req.messages);
      const controller = new AbortController();
      const timeout = setTimeout(
        () => controller.abort(),
        LIMITS.requestTimeoutMs,
      );
      const onAbort = () => controller.abort();
      req.signal?.addEventListener("abort", onAbort);

      try {
        const url = `${BASE}/models/${encodeURIComponent(req.model)}:streamGenerateContent?alt=sse&key=${apiKey}`;
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            contents,
            systemInstruction: system
              ? { parts: [{ text: system }] }
              : undefined,
            generationConfig: {
              temperature: req.temperature ?? 0.4,
              maxOutputTokens: Math.min(
                req.maxTokens ?? LIMITS.maxOutputTokens,
                LIMITS.maxOutputTokens,
              ),
              topP: req.topP,
              responseMimeType: req.json ? "application/json" : "text/plain",
            },
          }),
        });
        if (!res.ok) {
          throw normalizeProviderError("gemini", res.status, await res.text());
        }
        if (!res.body) {
          throw new AiError({
            code: "provider_error",
            message: "Gemini returned an empty stream body.",
            provider: "gemini",
          });
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let content = "";
        let usage: UsageStats | undefined;

        while (true) {
          if (req.signal?.aborted || controller.signal.aborted) {
            try {
              await reader.cancel("aborted");
            } catch {
              // ignore
            }
            throw new AiError({
              code: "cancelled",
              message: "Request was cancelled.",
              provider: "gemini",
            });
          }
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";
          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith("data:")) continue;
            const data = trimmed.slice(5).trim();
            if (!data || data === "[DONE]") continue;
            try {
              const json = JSON.parse(data) as {
                error?: { message?: string };
                candidates?: {
                  content?: { parts?: { text?: string }[] };
                }[];
                usageMetadata?: unknown;
              };
              if (json.error) {
                throw normalizeProviderError(
                  "gemini",
                  500,
                  JSON.stringify(json),
                );
              }
              const delta =
                json.candidates?.[0]?.content?.parts
                  ?.map((p) => p.text ?? "")
                  .join("") ?? "";
              if (delta) {
                content += delta;
                yield { type: "delta", text: delta };
              }
              const u = usageFrom(json.usageMetadata);
              if (u) {
                usage = u;
                yield { type: "usage", usage: u };
              }
            } catch (error) {
              if (error instanceof AiError) throw error;
              // ignore malformed SSE chunks
            }
          }
        }

        yield {
          type: "done",
          result: {
            content,
            model: req.model,
            provider: "gemini",
            usage,
          },
        };
      } finally {
        clearTimeout(timeout);
        req.signal?.removeEventListener("abort", onAbort);
      }
    },
  };
}
