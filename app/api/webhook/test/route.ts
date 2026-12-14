import { deliverWebhook, getWebhookStatus } from "@/lib/integrations/webhook";
import { clientIp, rateLimit } from "@/lib/security/rate-limit";
import { z } from "zod";

export const runtime = "nodejs";

const bodySchema = z.object({
  event: z.string().max(64).optional(),
});

export async function GET() {
  return Response.json({ webhook: getWebhookStatus() });
}

export async function POST(request: Request) {
  const limited = await rateLimit(`webhook:ip:${clientIp(request)}`, 10);
  if (!limited.ok) {
    return Response.json(
      { error: { code: "rate_limited", message: "Too many webhook tests." } },
      { status: 429 },
    );
  }

  let json: unknown = {};
  try {
    json = await request.json();
  } catch {
    json = {};
  }
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return Response.json(
      { error: { code: "invalid_request", message: "Invalid body." } },
      { status: 400 },
    );
  }

  // Public demo: only the server-configured WEBHOOK_URL is allowed.
  const result = await deliverWebhook({
    event: parsed.data.event || "webhook.test",
    timestamp: new Date().toISOString(),
    data: {
      source: "resolve-ai",
      message: "Test delivery from Resolve AI Integrations.",
    },
  });

  if (!result.ok) {
    return Response.json(
      { error: { code: "provider_error", message: result.error } },
      { status: 502 },
    );
  }
  return Response.json({ ok: true, status: result.status });
}
