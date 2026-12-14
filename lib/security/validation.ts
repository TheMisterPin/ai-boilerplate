import { z } from "zod";
import { LIMITS } from "@/lib/security/limits";
import {
  DEFAULT_MODEL,
  DEFAULT_PROVIDER,
  assertModelAllowed,
  resolveModelId,
  resolveProviderId,
} from "@/lib/ai/models";
import type { ProviderId } from "@/lib/ai/types";

export const chatMessageSchema = z.object({
  role: z.enum(["user", "assistant", "system"]),
  content: z.string().min(1).max(LIMITS.maxInputChars),
});

export const chatRequestSchema = z
  .object({
    messages: z.array(chatMessageSchema).min(1).max(LIMITS.maxMessages),
    provider: z.string().min(1).max(64),
    model: z.string().min(1).max(128),
    temperature: z.number().min(0).max(2).optional(),
    systemPrompt: z.string().max(4_000).optional(),
    personality: z.string().max(64).optional(),
    knowledge: z.boolean().optional(),
    transfer: z.boolean().optional(),
    assistantName: z.string().max(64).optional(),
  })
  .superRefine((value, ctx) => {
    const aggregate = value.messages.reduce(
      (sum, m) => sum + m.content.length,
      0,
    );
    if (aggregate > LIMITS.maxAggregateInputChars) {
      ctx.addIssue({
        code: "custom",
        message: `Conversation exceeds the aggregate input budget (${LIMITS.maxAggregateInputChars} characters).`,
        path: ["messages"],
      });
    }
  });

export type ChatRequestInput = z.infer<typeof chatRequestSchema>;

export function resolveChatTarget(input: {
  provider: string;
  model: string;
}): { provider: ProviderId; model: string } {
  const provider =
    resolveProviderId(input.provider) ??
    (["openrouter", "openai", "groq", "nvidia", "gemini"].includes(
      input.provider.toLowerCase(),
    )
      ? (input.provider.toLowerCase() as ProviderId)
      : null);

  if (!provider) {
    throw new Error(`Unknown provider "${input.provider}".`);
  }

  const model = resolveModelId(provider, input.model);
  if (!model) {
    throw new Error(
      `Model "${input.model}" is not allowlisted for ${provider}.`,
    );
  }

  assertModelAllowed(provider, model);
  return { provider, model };
}

export function defaultChatTarget() {
  return { provider: DEFAULT_PROVIDER, model: DEFAULT_MODEL };
}
