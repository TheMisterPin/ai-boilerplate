import type { ProviderId } from "./types";

export interface ModelOption {
  label: string;
  id: string;
  /** Free-to-operate for public demos (OpenRouter :free, etc.). */
  free: boolean;
}

/** Display label → API model id for each provider. */
export const PROVIDER_MODELS: Record<
  ProviderId,
  { label: string; models: ModelOption[] }
> = {
  openrouter: {
    label: "OpenRouter",
    models: [
      // Verified free on OpenRouter live catalog (2026-12-14); supports response_format.
      { label: "Gemma 4 31B (free)", id: "google/gemma-4-31b-it:free", free: true },
      {
        label: "Gemma 4 26B A4B (free)",
        id: "google/gemma-4-26b-a4b-it:free",
        free: true,
      },
      { label: "Free Models Router", id: "openrouter/free", free: true },
      { label: "GLM 5.3 (free)", id: "z-ai/glm-5.3:free", free: true },
      {
        label: "Nemotron 3.5 Lightning (free)",
        id: "nvidia/nemotron-3.5-lightning:free",
        free: true,
      },
    ],
  },
  openai: {
    label: "OpenAI",
    models: [
      { label: "GPT-4o mini", id: "gpt-4o-mini", free: false },
      { label: "GPT-4o", id: "gpt-4o", free: false },
    ],
  },
  groq: {
    label: "Groq",
    models: [
      { label: "Llama 3.3 70B", id: "llama-3.3-70b-versatile", free: false },
      { label: "Llama 3.1 8B", id: "llama-3.1-8b-instant", free: false },
    ],
  },
  nvidia: {
    label: "NVIDIA",
    models: [
      {
        label: "Llama 3.1 Nemotron 70B",
        id: "nvidia/llama-3.1-nemotron-70b-instruct",
        free: false,
      },
      {
        label: "Llama 3.1 8B Instruct",
        id: "meta/llama-3.1-8b-instruct",
        free: false,
      },
    ],
  },
  gemini: {
    label: "Gemini",
    models: [
      { label: "Gemini 2.5 Flash", id: "gemini-2.5-flash", free: false },
      { label: "Gemini 2.0 Flash", id: "gemini-2.0-flash", free: false },
    ],
  },
};

export const DEFAULT_PROVIDER: ProviderId = "openrouter";
export const DEFAULT_MODEL = "google/gemma-4-31b-it:free";

export function paidModelsAllowed(): boolean {
  const raw = process.env.ALLOW_PAID_MODELS?.trim().toLowerCase();
  return raw === "1" || raw === "true" || raw === "yes";
}

/** UI-facing map keyed by display provider name (preserves preferences UX). */
export function providersForUi(): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const meta of Object.values(PROVIDER_MODELS)) {
    // UI lists all allowlisted models; the server rejects paid ones unless
    // ALLOW_PAID_MODELS is enabled.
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

export function findModel(
  provider: ProviderId,
  modelId: string,
): ModelOption | undefined {
  return (PROVIDER_MODELS[provider]?.models ?? []).find((m) => m.id === modelId);
}

export function isAllowedModel(
  provider: ProviderId,
  modelId: string,
): boolean {
  const model = findModel(provider, modelId);
  if (!model) return false;
  if (model.free) return true;
  return paidModelsAllowed();
}

export function assertModelAllowed(
  provider: ProviderId,
  modelId: string,
): void {
  const model = findModel(provider, modelId);
  if (!model) {
    throw new Error(
      `Model "${modelId}" is not allowlisted for provider ${provider}.`,
    );
  }
  if (!model.free && !paidModelsAllowed()) {
    throw new Error(
      `Paid model "${modelId}" is disabled for the public demo. Set ALLOW_PAID_MODELS=true on the server to enable it, or choose a free OpenRouter model.`,
    );
  }
}

export function defaultModelLabel(provider: ProviderId = DEFAULT_PROVIDER): string {
  const models = PROVIDER_MODELS[provider].models;
  return (models.find((m) => m.free) ?? models[0]).label;
}
