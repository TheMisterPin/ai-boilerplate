import type { AiProvider, ProviderId } from "../types";
import { createOpenAiCompatibleProvider } from "./openai-compatible";
import { createGeminiProvider } from "./gemini";

const cache = new Map<ProviderId, AiProvider>();

export function getProvider(id: ProviderId): AiProvider {
  let provider = cache.get(id);
  if (provider) return provider;
  provider =
    id === "gemini"
      ? createGeminiProvider()
      : createOpenAiCompatibleProvider(id);
  cache.set(id, provider);
  return provider;
}
