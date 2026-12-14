import { providerCredentialStatus } from "@/lib/ai/env";
import { DEFAULT_MODEL, DEFAULT_PROVIDER } from "@/lib/ai/models";
import { getWebhookStatus } from "@/lib/integrations/webhook";

export const runtime = "nodejs";

export async function GET() {
  const providers = providerCredentialStatus();
  return Response.json({
    ok: true,
    defaultProvider: DEFAULT_PROVIDER,
    defaultModel: DEFAULT_MODEL,
    providers: Object.fromEntries(
      Object.entries(providers).map(([id, meta]) => [
        id,
        { configured: meta.configured, envVar: meta.envVar },
      ]),
    ),
    webhook: getWebhookStatus(),
  });
}
