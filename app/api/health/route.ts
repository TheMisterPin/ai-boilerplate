import { providerCredentialStatus } from "@/lib/ai/env";
import {
  DEFAULT_MODEL,
  DEFAULT_PROVIDER,
  paidModelsAllowed,
} from "@/lib/ai/models";
import { getWebhookStatus } from "@/lib/integrations/webhook";
import { persistenceKind } from "@/lib/rag/persistence";
import { LIMITS } from "@/lib/security/limits";

export const runtime = "nodejs";

export async function GET() {
  const providers = providerCredentialStatus();
  return Response.json({
    ok: true,
    defaultProvider: DEFAULT_PROVIDER,
    defaultModel: DEFAULT_MODEL,
    paidModelsAllowed: paidModelsAllowed(),
    persistence: persistenceKind(),
    limits: {
      maxUploadBytes: LIMITS.maxUploadBytes,
      maxDocsPerSession: LIMITS.maxDocsPerSession,
      dailyRequestBudget: LIMITS.dailyRequestBudget,
      rateLimitIpMax: LIMITS.rateLimitIpMax,
      maxAggregateInputChars: LIMITS.maxAggregateInputChars,
    },
    providers: Object.fromEntries(
      Object.entries(providers).map(([id, meta]) => [
        id,
        { configured: meta.configured, envVar: meta.envVar },
      ]),
    ),
    webhook: getWebhookStatus(),
  });
}
