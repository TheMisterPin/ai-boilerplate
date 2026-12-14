# Resolve AI

Interactive AI customer-support portfolio demo built with Next.js, TypeScript, Tailwind, and shadcn-style UI. The playground, knowledge base, and webhook integration are backed by a real server-side AI layer (not scripted replies).

## Features

- **Live AI Playground** — streaming chat; default knowledge base auto-seeds before the first turn
- **Knowledge Base + RAG** — PDF / TXT / Markdown extraction, chunking, BM25 retrieval, multi-source citations
- **Outbound webhook** — server-configured HTTPS destination only (n8n-compatible)
- **Demo protections** — IP + session + daily budgets, paid-model gate, timeouts, validation (no silent mock fallback)

## Quick start

```bash
pnpm install
cp .env.example .env.local
# set at least OPENROUTER_API_KEY for the default free model
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000).

### Default model

- **Provider:** OpenRouter  
- **Model:** `google/gemma-4-31b-it:free` (verified free on OpenRouter’s live catalog)

Get an OpenRouter key at [https://openrouter.ai/keys](https://openrouter.ai/keys).

Paid models (OpenAI / Groq / NVIDIA / Gemini) are **blocked** unless you set `ALLOW_PAID_MODELS=true` on the server.

## Supabase (recommended for Vercel)

Local/dev works with the in-memory fallback. For multi-instance / durable session docs + shared rate counters:

1. Create a free project at [supabase.com](https://supabase.com).
2. Open the SQL editor and run [`supabase/schema.sql`](./supabase/schema.sql).
3. Project Settings → API: copy **Project URL** and **service_role** key.
4. Set env vars:
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`

Without those vars the app clearly falls back to in-memory storage (documented in `/api/health` as `persistence: "memory"`).

## Scripts

| Command          | Description              |
| ---------------- | ------------------------ |
| `pnpm dev`       | Local development server |
| `pnpm build`     | Production build         |
| `pnpm start`     | Run production server    |
| `pnpm test`      | Unit tests (Vitest)      |
| `pnpm typecheck` | TypeScript check         |

## Environment

See [`.env.example`](./.env.example). All secrets are **server-only** (never `NEXT_PUBLIC_*`).

## Vercel deployment

1. Import the repo in Vercel.
2. Add env vars from `.env.example` (at minimum `OPENROUTER_API_KEY`; add Supabase for shared persistence).
3. Deploy. Framework preset: Next.js.

### Operational limits (free demo)

- Prefer Supabase free tier for session documents, chunks, and shared rate counters with TTL expiry.
- Memory fallback is for local/dev only — cold starts / multi-instance routing will not share state.
- IP rate limit is independent of the session cookie; a global daily budget caps public spend.
- Webhook delivery uses only `WEBHOOK_URL` (HTTPS); visitors cannot supply arbitrary destinations.
- Overview metrics are **mock analytics**; Conversations inbox entries are **sample transcripts**; Slack remains **simulated**.

## Docs

- [Architecture](./docs/architecture.md)
- [Frontend audit](./docs/audit.md)
- [Verification notes](./docs/verification.md)

## Related portfolio apps

This foundation is shared with planned **Extract AI** (structured document extraction) and **Qualify AI** (lead qualification). Keep `lib/ai`, `lib/rag`, `lib/security`, and webhook helpers domain-independent.
