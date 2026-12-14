import type { ProviderId } from "./types";

/** Display label → API model id for each provider. */
export const PROVIDER_MODELS: Record<
  ProviderId,
  { label: string; models: { label: string; id: string }[] }
> = {
  openrouter: {
    label: "OpenRouter",
    models: [
      // Verified free on OpenRouter live catalog (2026-12-14); supports response_format.
      { label: "Gemma 4 31B (free)", id: "google/gemma-4-31b-it:free" },
      { label: "Gemma 4 26B A4B (free)", id: "google/gemma-4-26b-a4b-it:free" },
      { label: "Free Models Router", id: "openrouter/free" },
      { label: "GLM 5.3 (free)", id: "z-ai/glm-5.3:free" },
      { label: "Nemotron 3.5 Lightning (free)", id: "nvidia/nemotron-3.5-lightning:free" },
    ],
  },
  openai: {
    label: "OpenAI",
    models: [
      { label: "GPT-4o mini", id: "gpt-4o-mini" },
      { label: "GPT-4o", id: "gpt-4o" },
    ],
  },
  groq: {
    label: "Groq",
    models: [
      { label: "Llama 3.3 70B", id: "llama-3.3-70b-versatile" },
      { label: "Llama 3.1 8B", id: "llama-3.1-8b-instant" },
    ],
  },
  nvidia: {
    label: "NVIDIA",
    models: [
      {
        label: "Llama 3.1 Nemotron 70B",
        id: "nvidia/llama-3.1-nemotron-70b-instruct",
      },
      { label: "Llama 3.1 8B Instruct", id: "meta/llama-3.1-8b-instruct" },
    ],
  },
  gemini: {
    label: "Gemini",
    models: [
      { label: "Gemini 2.5 Flash", id: "gemini-2.5-flash" },
      { label: "Gemini 2.0 Flash", id: "gemini-2.0-flash" },
    ],
  },
};

export const DEFAULT_PROVIDER: ProviderId = "openrouter";
export const DEFAULT_MODEL = "google/gemma-4-31b-it:free";

/** UI-facing map keyed by display provider name (preserves preferences UX). */
export function providersForUi(): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const meta of Object.values(PROVIDER_MODELS)) {
    out[meta.label] = meta.models.map((m) => m.label);
  }
  return out;
}

export function resolveProviderId(label: string): ProviderId | null {
  const entry = Object.entries(PROVIDER_MODELS).find(
    ([, v]) => v.label.toLowerCase() === label.toLowerCase(),
  );
  return (entry?.[0] as ProviderId) ?? null;
}

export function resolveModelId(
  provider: ProviderId,
  modelLabelOrId: string,
): string | null {
  const models = PROVIDER_MODELS[provider]?.models ?? [];
  const byLabel = models.find((m) => m.label === modelLabelOrId);
  if (byLabel) return byLabel.id;
  const byId = models.find((m) => m.id === modelLabelOrId);
  return byId?.id ?? null;
}

export function isAllowedModel(
  provider: ProviderId,
  modelId: string,
): boolean {
  return (PROVIDER_MODELS[provider]?.models ?? []).some((m) => m.id === modelId);
}

export function defaultModelLabel(provider: ProviderId = DEFAULT_PROVIDER): string {
  return PROVIDER_MODELS[provider].models[0].label;
}
