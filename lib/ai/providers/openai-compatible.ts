import { AiError, normalizeProviderError } from "../errors";
import type {
  AiProvider,
  ChatMessage,
  CompletionRequest,
  CompletionResult,
  ProviderId,
  StreamEvent,
  UsageStats,
} from "../types";
import { getProviderApiKey } from "../env";
import { LIMITS } from "@/lib/security/limits";

interface Endpoint {
  baseUrl: string;
  defaultHeaders?: Record<string, string>;
}

const ENDPOINTS: Record<Exclude<ProviderId, "gemini">, Endpoint> = {
  openrouter: {
    baseUrl: "https://openrouter.ai/api/v1",
    defaultHeaders: {
      "HTTP-Referer": process.env.OPENROUTER_SITE_URL ?? "https://localhost",
      "X-Title": process.env.OPENROUTER_APP_NAME ?? "Resolve AI",
    },
  },
  openai: { baseUrl: "https://api.openai.com/v1" },
  groq: { baseUrl: "https://api.groq.com/openai/v1" },
  nvidia: { baseUrl: "https://integrate.api.nvidia.com/v1" },
};

function usageFrom(raw: unknown): UsageStats | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const u = raw as Record<string, number>;
  return {
    promptTokens: u.prompt_tokens,
    completionTokens: u.completion_tokens,
    totalTokens: u.total_tokens,
  };
}

function buildBody(req: CompletionRequest, stream: boolean) {
  const body: Record<string, unknown> = {
    model: req.model,
    messages: req.messages.map((m: ChatMessage) => ({
      role: m.role,
      content: m.content,
    })),
    temperature: req.temperature ?? 0.4,
    max_tokens: Math.min(
      req.maxTokens ?? LIMITS.maxOutputTokens,
      LIMITS.maxOutputTokens,
    ),
    stream,
  };
  if (req.topP != null) body.top_p = req.topP;
  if (req.json) body.response_format = { type: "json_object" };
  // stream_options is OpenAI/OpenRouter-oriented; other hosts may reject it.
  if (stream && (req.provider === "openai" || req.provider === "openrouter")) {
    body.stream_options = { include_usage: true };
  }
  return body;
}

async function* readSse(
  reader: ReadableStreamDefaultReader<Uint8Array>,
  provider: ProviderId,
  model: string,
): AsyncGenerator<StreamEvent> {
  const decoder = new TextDecoder();
  let buffer = "";
  let content = "";
  let usage: UsageStats | undefined;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split("\n");
    buffer = parts.pop() ?? "";
    for (const line of parts) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data:")) continue;
      const data = trimmed.slice(5).trim();
      if (!data || data === "[DONE]") continue;
      try {
        const json = JSON.parse(data) as {
          choices?: { delta?: { content?: string }; finish_reason?: string }[];
          usage?: unknown;
          model?: string;
        };
        const delta = json.choices?.[0]?.delta?.content;
        if (delta) {
          content += delta;
          yield { type: "delta", text: delta };
        }
        const chunkUsage = usageFrom(json.usage);
        if (chunkUsage) {
          usage = chunkUsage;
          yield { type: "usage", usage: chunkUsage };
        }
        if (json.model) model = json.model;
      } catch {
        // ignore malformed SSE chunks
      }
    }
  }

  const result: CompletionResult = {
    content,
    model,
    provider,
    usage,
  };
  yield { type: "done", result };
}

export function createOpenAiCompatibleProvider(
  id: Exclude<ProviderId, "gemini">,
): AiProvider {
  const endpoint = ENDPOINTS[id];

  async function request(
    req: CompletionRequest,
    stream: boolean,
  ): Promise<Response> {
    const apiKey = getProviderApiKey(id);
    if (!apiKey) {
      throw new AiError({
        code: "missing_credentials",
        message: `Server is missing credentials for ${id}. Set the provider API key in the environment.`,
        provider: id,
      });
    }

    const controller = new AbortController();
    const timeout = setTimeout(
      () => controller.abort(),
      LIMITS.requestTimeoutMs,
    );
    const onAbort = () => controller.abort();
    req.signal?.addEventListener("abort", onAbort);

    try {
      const res = await fetch(`${endpoint.baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          ...endpoint.defaultHeaders,
        },
        body: JSON.stringify(buildBody(req, stream)),
        signal: controller.signal,
      });
      if (!res.ok) {
        const body = await res.text();
        throw normalizeProviderError(id, res.status, body);
      }
      return res;
    } finally {
      clearTimeout(timeout);
      req.signal?.removeEventListener("abort", onAbort);
    }
  }

  return {
    id,
    async complete(req) {
      const res = await request(req, false);
      const json = (await res.json()) as {
        choices?: { message?: { content?: string }; finish_reason?: string }[];
        usage?: unknown;
        model?: string;
      };
      const content = json.choices?.[0]?.message?.content ?? "";
      return {
        content,
        model: json.model ?? req.model,
        provider: id,
        usage: usageFrom(json.usage),
        finishReason: json.choices?.[0]?.finish_reason,
      };
    },
    async *stream(req): AsyncGenerator<StreamEvent> {
      const res = await request(req, true);
      if (!res.body) {
        throw new AiError({
          code: "provider_error",
          message: "Provider returned an empty stream body.",
          provider: id,
        });
      }
      yield* readSse(res.body.getReader(), id, req.model);
    },
  };
}
