# Architecture

Resolve AI is the first of three portfolio apps (Resolve / Extract / Qualify) that share a domain-independent AI foundation.

## Layers

```
components/*          Resolve UI (preserved visual design)
app/api/*             Next.js route handlers (credentials stay server-side)
lib/resolve/*         Resolve-specific chat orchestration + citations
lib/ai/*              Provider-agnostic completions/streaming
lib/rag/*             Extract → chunk → retrieve (BM25) abstraction
lib/integrations/*    Webhook delivery + status
lib/security/*        Validation, rate limits, SSRF checks
```

## AI providers

| Provider   | Adapter              | Notes                                      |
| ---------- | -------------------- | ------------------------------------------ |
| OpenRouter | OpenAI-compatible    | **Default** — free model allowlist         |
| OpenAI     | OpenAI-compatible    | GPT-4o / mini                              |
| Groq       | OpenAI-compatible    | Llama models                               |
| NVIDIA NIM | OpenAI-compatible    | integrate.api.nvidia.com                   |
| Gemini     | Dedicated REST       | `generativelanguage.googleapis.com`        |

Defaults (verified against OpenRouter live catalog on 2026-12-14):

- Provider: `openrouter`
- Model: `google/gemma-4-31b-it:free` (supports `response_format`, tools, streaming)

Allowlists live in `lib/ai/models.ts`. Unknown provider/model pairs are rejected.

## Knowledge / RAG

1. Upload hits `POST /api/documents` (multipart).
2. Text extraction for PDF / TXT / Markdown (`lib/rag/extract.ts`).
3. Chunking (`lib/rag/chunk.ts`) → BM25 index (`lib/rag/bm25.ts`).
4. Chat retrieval injects passages; model returns JSON `{ answer, citations }`.
5. Citations are filtered to retrieved document IDs only — never fabricated.

### Session storage (Vercel-compatible, free)

- HttpOnly cookie `resolve_ai_session`.
- In-process `Map` on `globalThis` with TTL.
- **Limits**: cold starts / multi-instance routing can drop memory; UI re-seeds Forma demo docs via `GET /api/documents?seed=1`. Suitable for a public demo, not durable multi-tenant storage.
- Future: swap `Retriever` + store for embeddings + Supabase pgvector without changing UI contracts.

## Integrations

- **Outbound Webhook**: functional, SSRF-checked `POST` with optional HMAC signature (`X-Resolve-Signature`). Suitable for n8n.
- Provider cards: status from `/api/health` (`available` vs `configured`).
- Slack / decorative n8n card: explicitly `simulated`.

## Public demo protections

- In-memory rate limiting (per instance)
- Zod request validation + size clamps
- Output token cap + request timeout
- Provider/model allowlists
- SSRF protection for webhooks
- Normalized provider errors (quota, auth, rate limit) — **no silent simulation fallback**

## Shared foundation for Extract AI / Qualify AI

Reuse as-is: `lib/ai`, `lib/rag` interfaces, `lib/security`, `lib/integrations/webhook`.  
Keep product prompts, citation UX, and seed corpora in per-app `lib/<product>/` modules.
