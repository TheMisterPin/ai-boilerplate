import { toPublicError } from "@/lib/ai/errors";
import { streamResolveChat } from "@/lib/resolve/chat";
import { deliverWebhook, getWebhookStatus } from "@/lib/integrations/webhook";
import { enforceChatRateLimits } from "@/lib/security/rate-limit";
import {
  chatRequestSchema,
  resolveChatTarget,
} from "@/lib/security/validation";
import {
  readSessionIdFromRequest,
  sessionCookieHeader,
} from "@/lib/session";
import { waitUntil } from "@vercel/functions";
import { randomUUID } from "node:crypto";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  const existing = readSessionIdFromRequest(request);
  const sessionId = existing ?? randomUUID();
  const setCookie = !existing;

  const limited = await enforceChatRateLimits(request, sessionId);
  if (!limited.ok) {
    return Response.json(
      { error: limited.error },
      {
        status: limited.status,
        headers: rateHeaders(
          limited.resetAt,
          limited.remaining,
          setCookie,
          sessionId,
        ),
      },
    );
  }

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return Response.json(
      { error: { code: "invalid_request", message: "Invalid JSON body." } },
      { status: 400, headers: cookieHeader(setCookie, sessionId) },
    );
  }

  const parsed = chatRequestSchema.safeParse(json);
  if (!parsed.success) {
    return Response.json(
      {
        error: {
          code: "invalid_request",
          message: parsed.error.issues[0]?.message ?? "Invalid chat request.",
        },
      },
      { status: 400, headers: cookieHeader(setCookie, sessionId) },
    );
  }

  let target: {
    provider: ReturnType<typeof resolveChatTarget>["provider"];
    model: string;
  };
  try {
    target = resolveChatTarget(parsed.data);
  } catch (error) {
    return Response.json(
      {
        error: {
          code: "invalid_request",
          message:
            error instanceof Error ? error.message : "Invalid provider/model.",
        },
      },
      { status: 400, headers: cookieHeader(setCookie, sessionId) },
    );
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (obj: unknown) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(obj)}\n\n`));
      };
      try {
        for await (const event of streamResolveChat({
          sessionId,
          provider: target.provider,
          model: target.model,
          temperature: parsed.data.temperature,
          systemPrompt: parsed.data.systemPrompt,
          personality: parsed.data.personality,
          knowledge: parsed.data.knowledge,
          transfer: parsed.data.transfer,
          assistantName: parsed.data.assistantName,
          messages: parsed.data.messages,
          signal: request.signal,
        })) {
          if (request.signal.aborted) break;
          send(event);
        }

        const webhook = getWebhookStatus();
        if (webhook.status === "configured") {
          const lastUser = [...parsed.data.messages]
            .reverse()
            .find((m) => m.role === "user");
          const delivery = deliverWebhook({
            event: "playground.message",
            timestamp: new Date().toISOString(),
            data: {
              sessionId,
              provider: target.provider,
              model: target.model,
              userMessagePreview: lastUser?.content.slice(0, 200) ?? "",
            },
          });
          // Prefer Vercel waitUntil when available; still await so delivery finishes
          // before the function freezes on platforms without an extension.
          try {
            waitUntil(delivery);
          } catch {
            // ignore if waitUntil is unavailable outside Vercel
          }
          await delivery;
        }
        send({ type: "end" });
      } catch (error) {
        send({ type: "error", error: toPublicError(error) });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      ...Object.fromEntries(
        Object.entries(
          rateHeaders(
            limited.resetAt,
            limited.remaining,
            setCookie,
            sessionId,
          ),
        ),
      ),
    },
  });
}

function cookieHeader(set: boolean, sessionId: string): HeadersInit {
  return set ? { "Set-Cookie": sessionCookieHeader(sessionId) } : {};
}

function rateHeaders(
  resetAt: number,
  remaining: number,
  setCookie: boolean,
  sessionId: string,
): HeadersInit {
  return {
    "X-RateLimit-Remaining": String(remaining),
    "X-RateLimit-Reset": String(Math.ceil(resetAt / 1000)),
    ...cookieHeader(setCookie, sessionId),
  };
}
