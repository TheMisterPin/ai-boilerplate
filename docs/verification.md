# Verification notes

## Automated (this environment)

- `pnpm test` — 13 unit tests (BM25/chunking/citations, SSRF/rate-limit/validation/error normalization, mocked OpenRouter SSE streaming)
- `pnpm typecheck` — clean
- `pnpm build` — Next.js production build succeeded (routes: `/api/chat`, `/api/documents`, `/api/health`, `/api/webhook/test`)

## Not verified live

No provider API keys were present in the agent environment. Live OpenRouter / OpenAI / Groq / NVIDIA / Gemini calls and live webhook delivery were **not** exercised end-to-end. Provider HTTP behavior is covered with mocked `fetch`.

After setting `OPENROUTER_API_KEY` (or another provider key), smoke-test:

1. Knowledge Base → confirm seed docs index
2. Playground → ask “How long do refunds take?” with knowledge on
3. Integrations → send webhook test (requires `WEBHOOK_URL` or pasted HTTPS URL)
