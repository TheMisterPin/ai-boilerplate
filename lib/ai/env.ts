import "server-only";

import type { ProviderId } from "./types";
import { LIMITS } from "@/lib/security/limits";

export { LIMITS };

const ENV_KEYS: Record<ProviderId, string> = {
  openrouter: "OPENROUTER_API_KEY",
  openai: "OPENAI_API_KEY",
  groq: "GROQ_API_KEY",
  nvidia: "NVIDIA_API_KEY",
  gemini: "GOOGLE_GENERATIVE_AI_API_KEY",
};

export function getProviderApiKey(provider: ProviderId): string | undefined {
  const key = process.env[ENV_KEYS[provider]]?.trim();
  return key || undefined;
}

export function providerCredentialStatus(): Record<
  ProviderId,
  { envVar: string; configured: boolean }
> {
  const out = {} as Record<
    ProviderId,
    { envVar: string; configured: boolean }
  >;
  for (const [id, envVar] of Object.entries(ENV_KEYS) as [
    ProviderId,
    string,
  ][]) {
    out[id] = { envVar, configured: Boolean(process.env[envVar]?.trim()) };
  }
  return out;
}

export function getWebhookConfig(): {
  url?: string;
  secret?: string;
} {
  return {
    url: process.env.WEBHOOK_URL?.trim() || undefined,
    secret: process.env.WEBHOOK_SECRET?.trim() || undefined,
  };
}
