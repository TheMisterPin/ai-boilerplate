import { deliverWebhook, getWebhookStatus } from "@/lib/integrations/webhook";
import { clientKey, rateLimit } from "@/lib/security/rate-limit";
import { assertSafeOutboundUrl } from "@/lib/security/ssrf";
import { z } from "zod";

export const runtime = "nodejs";

const bodySchema = z.object({
  url: z.string().url().optional(),
  event: z.string().max(64).optional(),
});

export async function GET() {
  return Response.json({ webhook: getWebhookStatus() });
}

export async function POST(request: Request) {
  const limited = rateLimit(`webhook:${clientKey(request)}`, 10);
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

  if (parsed.data.url) {
    try {
      await assertSafeOutboundUrl(parsed.data.url);
    } catch (error) {
      return Response.json(
        {
          error: {
            code: "invalid_request",
            message: error instanceof Error ? error.message : "Unsafe URL.",
          },
        },
        { status: 400 },
      );
    }
  }

  const result = await deliverWebhook(
    {
      event: parsed.data.event || "webhook.test",
      timestamp: new Date().toISOString(),
      data: {
        source: "resolve-ai",
        message: "Test delivery from Resolve AI Integrations.",
      },
    },
    parsed.data.url,
  );

  if (!result.ok) {
    return Response.json(
      { error: { code: "provider_error", message: result.error } },
      { status: 502 },
    );
  }
  return Response.json({ ok: true, status: result.status });
}
