import "server-only";

import { stream as streamAi, complete as completeAi } from "@/lib/ai/service";
import type { ChatMessage, ProviderId, StreamEvent } from "@/lib/ai/types";
import { LIMITS, clampMessages } from "@/lib/security/limits";
import {
  buildKnowledgePrompt,
  parseGroundedResponse,
} from "@/lib/rag/context";
import {
  ensureDefaultKnowledge,
  getDocument,
  retrieve,
} from "@/lib/rag/store";
import type { StoredDocument } from "@/lib/rag/types";

export interface ResolveChatOptions {
  sessionId: string;
  provider: ProviderId;
  model: string;
  temperature?: number;
  systemPrompt?: string;
  personality?: string;
  knowledge?: boolean;
  transfer?: boolean;
  assistantName?: string;
  messages: { role: "user" | "assistant" | "system"; content: string }[];
  signal?: AbortSignal;
}

export interface ResolveCitation {
  id: string;
  name: string;
  body: string;
}

function composeSystem(opts: ResolveChatOptions, knowledgeBlock?: string) {
  const name = opts.assistantName?.trim() || "Nova";
  const bits = [
    opts.systemPrompt?.trim() ||
      `You are ${name}, a customer support assistant. Answer clearly. Never invent order details.`,
  ];
  if (opts.personality) {
    bits.push(`Personality: ${opts.personality}.`);
  }
  if (opts.transfer) {
    bits.push(
      "If the user asks for a human/agent/manager, acknowledge handoff politely and explain that a specialist would take over in production.",
    );
  }
  if (knowledgeBlock) bits.push(knowledgeBlock);
  else if (opts.knowledge === false) {
    bits.push(
      "Knowledge base is disabled for this turn. Do not claim document citations.",
    );
  }
  return bits.join("\n\n");
}

function lastUserText(
  messages: ResolveChatOptions["messages"],
): string {
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].role === "user") return messages[i].content;
  }
  return "";
}

export async function prepareResolveMessages(opts: ResolveChatOptions): Promise<{
  messages: ChatMessage[];
  allowedDocs: Map<string, StoredDocument>;
  useJson: boolean;
  hadRetrievalHits: boolean;
}> {
  // Ensure default Forma corpus exists before the first playground turn.
  if (opts.knowledge !== false) {
    await ensureDefaultKnowledge(opts.sessionId);
  }

  const history = clampMessages(
    opts.messages.filter((m) => m.role === "user" || m.role === "assistant"),
  );
  const allowedDocs = new Map<string, StoredDocument>();
  let knowledgeBlock: string | undefined;
  let useJson = false;
  let hadRetrievalHits = false;

  if (opts.knowledge !== false) {
    const hits = await retrieve(
      opts.sessionId,
      lastUserText(history),
      LIMITS.maxRetrievalChunks,
    );
    hadRetrievalHits = hits.length > 0;
    for (const hit of hits) {
      const doc = await getDocument(opts.sessionId, hit.chunk.documentId);
      if (doc) allowedDocs.set(doc.id, doc);
    }
    knowledgeBlock = buildKnowledgePrompt(hits);
    useJson = true;
  }

  const messages: ChatMessage[] = [
    { role: "system", content: composeSystem(opts, knowledgeBlock) },
    ...history.map((m) => ({
      role: m.role as "user" | "assistant",
      content: m.content,
    })),
  ];

  return { messages, allowedDocs, useJson, hadRetrievalHits };
}

export async function* streamResolveChat(
  opts: ResolveChatOptions,
): AsyncGenerator<
  | StreamEvent
  | {
      type: "meta";
      citations: ResolveCitation[];
      grounded: boolean;
      structured: boolean;
      unsupported: boolean;
    }
> {
  const { messages, allowedDocs, useJson, hadRetrievalHits } =
    await prepareResolveMessages(opts);
  let assembled = "";

  for await (const event of streamAi({
    provider: opts.provider,
    model: opts.model,
    messages,
    temperature: opts.temperature,
    maxTokens: LIMITS.maxOutputTokens,
    json: useJson,
    signal: opts.signal,
  })) {
    if (event.type === "delta") {
      assembled += event.text;
      if (!useJson) yield event;
    } else if (event.type === "done") {
      if (useJson) {
        const grounded = parseGroundedResponse(
          assembled || event.result.content,
          allowedDocs,
          hadRetrievalHits,
        );
        yield { type: "delta", text: grounded.answer };
        yield {
          type: "meta",
          grounded: grounded.grounded,
          structured: grounded.structured,
          unsupported: grounded.unsupported,
          citations: grounded.citations.map((d) => ({
            id: d.id,
            name: d.name,
            body: d.body.slice(0, 4_000),
          })),
        };
        yield {
          type: "done",
          result: { ...event.result, content: grounded.answer },
        };
      } else {
        yield {
          type: "meta",
          grounded: false,
          structured: true,
          unsupported: false,
          citations: [],
        };
        yield event;
      }
    } else {
      yield event;
    }
  }
}

export async function completeResolveChat(opts: ResolveChatOptions) {
  const { messages, allowedDocs, useJson, hadRetrievalHits } =
    await prepareResolveMessages(opts);
  const result = await completeAi({
    provider: opts.provider,
    model: opts.model,
    messages,
    temperature: opts.temperature,
    maxTokens: LIMITS.maxOutputTokens,
    json: useJson,
    signal: opts.signal,
  });
  if (!useJson) {
    return {
      ...result,
      citations: [] as ResolveCitation[],
      grounded: false,
      structured: true,
      unsupported: false,
    };
  }
  const grounded = parseGroundedResponse(
    result.content,
    allowedDocs,
    hadRetrievalHits,
  );
  return {
    ...result,
    content: grounded.answer,
    citations: grounded.citations.map((d) => ({
      id: d.id,
      name: d.name,
      body: d.body.slice(0, 4_000),
    })),
    grounded: grounded.grounded,
    structured: grounded.structured,
    unsupported: grounded.unsupported,
  };
}
