# Resolve AI

Interactive AI customer-support portfolio demo built with Next.js, TypeScript, Tailwind, and shadcn-style UI. The playground, knowledge base, and webhook integration are backed by a real server-side AI layer (not scripted replies).

## Features

- **Live AI Playground** — streaming chat via OpenRouter / OpenAI / Groq / NVIDIA / Gemini
- **Knowledge Base + RAG** — PDF / TXT / Markdown extraction, chunking, BM25 retrieval, grounded citations
- **Outbound webhook** — n8n-compatible HTTPS delivery with SSRF protection
- **Demo protections** — rate limits, allowlists, timeouts, validation (no silent mock fallback)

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

## Scripts

| Command        | Description                |
| -------------- | -------------------------- |
| `pnpm dev`     | Local development server   |
| `pnpm build`   | Production build           |
| `pnpm start`   | Run production server      |
| `pnpm test`    | Unit tests (Vitest)        |
| `pnpm typecheck` | TypeScript check         |

## Environment

See [`.env.example`](./.env.example). All provider keys are **server-only** (never `NEXT_PUBLIC_*`).

Optional secrets for Cursor Apps / hosting: `OPENROUTER_API_KEY`, `OPENAI_API_KEY`, `GROQ_API_KEY`, `NVIDIA_API_KEY`, `GOOGLE_GENERATIVE_AI_API_KEY`, `WEBHOOK_URL`, `WEBHOOK_SECRET`.

## Vercel deployment

1. Import the repo in Vercel.
2. Add the same env vars from `.env.example` in Project Settings → Environment Variables.
3. Deploy. Framework preset: Next.js.

### Operational limits (free demo)

- Document index is stored in-memory per serverless instance + session cookie. Cold starts can empty the index; the Knowledge Base re-seeds demo docs automatically.
- Rate limiting is best-effort per instance (no paid Redis required).
- Overview dashboard numbers are **mock analytics** for presentation.

## Docs

- [Architecture](./docs/architecture.md)
- [Frontend audit](./docs/audit.md)

## Related portfolio apps

This foundation is shared with planned **Extract AI** (structured document extraction) and **Qualify AI** (lead qualification). Keep `lib/ai`, `lib/rag`, `lib/security`, and webhook helpers domain-independent.
