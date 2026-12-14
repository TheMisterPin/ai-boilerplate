# Verification notes

## Automated (this environment)

- `pnpm test` — unit/regression tests (BM25, citations/grounding, SSRF, rate limits, paid-model gate, aggregate budget, KB seed idempotency, doc-cap bypass, mocked SSE streaming + embedded SSE errors)
- `pnpm typecheck`
- `pnpm build`

## Not verified live

No provider API keys or Supabase credentials were present in the agent environment.

**Not exercised end-to-end against live services:**

- OpenRouter / OpenAI / Groq / NVIDIA / Gemini completions
- Supabase persistence / shared rate counters
- Real `WEBHOOK_URL` delivery

Provider HTTP and SSE error handling are covered with mocked `fetch`. Persistence and rate-limit shared paths fall back to memory when Supabase is unset.

## After configuring secrets

1. Set `OPENROUTER_API_KEY` (and optionally Supabase + `WEBHOOK_URL`).
2. Open Playground first (without visiting Knowledge Base) → ask about refunds.
3. Confirm `/api/health` shows `persistence: "supabase"` when configured.
4. Confirm paid model selection returns a clear error unless `ALLOW_PAID_MODELS=true`.
