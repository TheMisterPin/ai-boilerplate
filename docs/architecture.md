# Architecture

Resolve AI is the first of three portfolio apps (Resolve / Extract / Qualify) that share a domain-independent AI foundation.

## Layers

```
components/*          Resolve UI (preserved visual design)
app/api/*             Next.js route handlers (credentials stay server-side)
lib/resolve/*         Resolve-specific chat orchestration + citations
lib/ai/*              Provider-agnostic completions/streaming
lib/rag/*             Extract → chunk → retrieve (BM25) + persistence adapters
lib/integrations/*    Webhook delivery + status
lib/security/*        Validation, rate limits, SSRF checks
```

## AI providers

| Provider   | Adapter              | Notes                                      |
| ---------- | -------------------- | ------------------------------------------ |
| OpenRouter | OpenAI-compatible    | **Default** — free model allowlist         |
| OpenAI     | OpenAI-compatible    | Paid — blocked unless `ALLOW_PAID_MODELS` |
| Groq       | OpenAI-compatible    | Paid — blocked unless enabled              |
| NVIDIA NIM | OpenAI-compatible    | Paid — blocked unless enabled              |
| Gemini     | Dedicated REST       | Paid — blocked unless enabled              |

Defaults (verified against OpenRouter live catalog on 2026-12-14):

- Provider: `openrouter`
- Model: `google/gemma-4-31b-it:free`

Allowlists live in `lib/ai/models.ts`. Unknown or unpaid (when disabled) models are rejected server-side.

## Knowledge / RAG

1. `ensureDefaultKnowledge(sessionId)` runs before the first playground turn and on document routes (idempotent Forma seed corpus).
2. Upload hits `POST /api/documents` (multipart). Unknown document IDs still count toward the per-session cap.
3. Text extraction for PDF / TXT / Markdown → chunking → BM25 retrieval.
4. Chat injects passages; model returns JSON `{ answer, citations, unsupported }`.
5. Citations are filtered to retrieved document IDs only. `grounded` is true only when at least one allowlisted citation exists — never merely because KB mode is on.

### Session persistence

| Mode | When | Behavior |
| --- | --- | --- |
| **Supabase** | `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` set | Documents/chunks/rate counters in Postgres; `expires_at` TTL per session |
| **Memory fallback** | Credentials missing | In-process `Map` (fine for local/dev; not multi-instance safe) |

Schema: [`supabase/schema.sql`](../supabase/schema.sql). Retrieval still uses the BM25 `Retriever` abstraction after loading session chunks.

## Integrations

- **Outbound Webhook**: only server `WEBHOOK_URL` (HTTPS). Visitor-supplied destinations are disabled in public demo mode. Delivery is awaited (and also passed to Vercel `waitUntil` when available).
- Provider cards: status from `/api/health`.
- Slack / decorative n8n card: explicitly **simulated**.

## Public demo protections

- IP rate limit (independent of session cookie) + per-session window + global daily budget
- Shared counters via Supabase when configured; otherwise memory fallback
- Zod validation, per-message + aggregate input budgets, output token cap
- Request timeout remains active through SSE body consumption; embedded SSE errors are surfaced
- Paid-model gate (`ALLOW_PAID_MODELS`)
- SSRF + HTTPS-only webhook destination
- **No silent simulation fallback** on inference failure

## Honest demo labels

- Overview metrics: mock analytics
- Conversations inbox: sample portfolio transcripts
- Unsupported integrations: simulated

## Operational limitations

- Without Supabase, session RAG and rate limits are instance-local.
- Supabase free tier has fair-use quotas; run the SQL schema once per project.
- Daily request budget is a soft public-demo guard, not billing.
- Live provider quality depends on free-model availability/rate limits at OpenRouter.

## Shared foundation for Extract AI / Qualify AI

Reuse: `lib/ai`, `lib/rag` (including persistence adapters), `lib/security`, webhook helper.  
Keep product prompts, citation UX, and seed corpora in per-app modules.
