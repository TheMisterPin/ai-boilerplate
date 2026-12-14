import "server-only";

import { createHmac } from "node:crypto";
import { getWebhookConfig } from "@/lib/ai/env";
import { assertSafeOutboundUrl } from "@/lib/security/ssrf";

export type WebhookStatus = "available" | "configured" | "simulated";

export function getWebhookStatus(): {
  status: WebhookStatus;
  hasSecret: boolean;
  publicOverrideAllowed: false;
} {
  const { url, secret } = getWebhookConfig();
  if (url) {
    return {
      status: "configured",
      hasSecret: Boolean(secret),
      publicOverrideAllowed: false,
    };
  }
  return {
    status: "available",
    hasSecret: false,
    publicOverrideAllowed: false,
  };
}

export interface WebhookPayload {
  event: string;
  timestamp: string;
  data: Record<string, unknown>;
}

/**
 * Deliver to the server-configured WEBHOOK_URL only.
 * Visitor-supplied destinations are rejected in public demo mode.
 */
export async function deliverWebhook(
  payload: WebhookPayload,
): Promise<{ ok: true; status: number } | { ok: false; error: string }> {
  const config = getWebhookConfig();
  const target = config.url;
  if (!target) {
    return {
      ok: false,
      error:
        "Webhook is not configured. Set WEBHOOK_URL on the server to an HTTPS endpoint (e.g. n8n).",
    };
  }

  let url: URL;
  try {
    url = await assertSafeOutboundUrl(target);
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "Unsafe webhook URL.",
    };
  }

  if (url.protocol !== "https:") {
    return {
      ok: false,
      error: "WEBHOOK_URL must use HTTPS in public demo mode.",
    };
  }

  const body = JSON.stringify(payload);
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "User-Agent": "ResolveAI-Webhook/1.0",
    "X-Resolve-Event": payload.event,
  };
  if (config.secret) {
    headers["X-Resolve-Signature"] = createHmac("sha256", config.secret)
      .update(body)
      .digest("hex");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);
  try {
    const res = await fetch(url.toString(), {
      method: "POST",
      headers,
      body,
      signal: controller.signal,
      redirect: "manual",
    });
    if (res.status >= 300 && res.status < 400) {
      return { ok: false, error: "Webhook redirects are not followed." };
    }
    if (!res.ok) {
      return {
        ok: false,
        error: `Webhook endpoint returned HTTP ${res.status}.`,
      };
    }
    return { ok: true, status: res.status };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error ? error.message : "Webhook delivery failed.",
    };
  } finally {
    clearTimeout(timeout);
  }
}
