/** Domain-independent chat / completion types shared by all portfolio apps. */

export type ProviderId =
  | "openrouter"
  | "openai"
  | "groq"
  | "nvidia"
  | "gemini";

export type ChatRole = "system" | "user" | "assistant";

export interface ChatMessage {
  role: ChatRole;
  content: string;
}

export interface GenerationParams {
  temperature?: number;
  maxTokens?: number;
  topP?: number;
  /** Request JSON object response when the provider/model supports it. */
  json?: boolean;
  /** Abort / timeout signal from the route handler. */
  signal?: AbortSignal;
}

export interface CompletionRequest extends GenerationParams {
  provider: ProviderId;
  model: string;
  messages: ChatMessage[];
  stream?: boolean;
}

export interface UsageStats {
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
}

export interface CompletionResult {
  content: string;
  model: string;
  provider: ProviderId;
  usage?: UsageStats;
  finishReason?: string;
}

export type StreamEvent =
  | { type: "delta"; text: string }
  | { type: "usage"; usage: UsageStats }
  | { type: "done"; result: CompletionResult }
  | { type: "error"; error: NormalizedAiError };

export interface NormalizedAiError {
  code:
    | "missing_credentials"
    | "invalid_request"
    | "unauthorized"
    | "rate_limited"
    | "quota_exhausted"
    | "timeout"
    | "provider_error"
    | "model_unavailable"
    | "cancelled"
    | "internal";
  message: string;
  status?: number;
  provider?: ProviderId;
  retryable?: boolean;
}

export interface AiProvider {
  id: ProviderId;
  complete(req: CompletionRequest): Promise<CompletionResult>;
  stream(req: CompletionRequest): AsyncGenerator<StreamEvent, void, unknown>;
}
