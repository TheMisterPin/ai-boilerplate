# Resolve AI — Frontend Audit

Date: 2026-12-14  
Scope: existing UI scaffold before backend / AI integration.

## What exists

- **Stack**: Next.js App Router, TypeScript, Tailwind v4, shadcn-style UI primitives, Recharts.
- **Surface**: single-page workspace (`app/page.tsx`) with hash routing across Overview, AI Playground, Knowledge Base, Conversations, Integrations, Settings.
- **Brand**: Resolve AI / Forma demo customer-support persona (`lib/config.ts`, `lib/demo.ts`).

## Simulated functionality

| Area | Mechanism | Notes |
| --- | --- | --- |
| Playground replies | `lib/simulation.ts` `respond()` / `stream()` | Regex → canned document body; character-delay “streaming”. |
| Knowledge Base | `processDocument()` | Fake delays; only `.txt`/`.md` text read locally; PDFs keep seed `body`. |
| Integrations | `components/integrations.tsx` | Toggle “Demo connected”; never calls outbound APIs. |
| Conversations inbox | `lib/demo.ts` seed data | Static history; not live transcripts. |
| Overview metrics | `volumes` + formulas | Mock analytics; keep labeled as such. |
| Provider/model prefs | Display labels only | No credentials, no real inference. |

## Architectural limitations

1. **No API routes** — all logic is client-side; cannot hold secrets or call providers safely.
2. **No session isolation** — document state is React `useState`; shared only in-tab, not server-backed.
3. **No retrieval** — “RAG” is keyword routing over six seed documents.
4. **Provider list is cosmetic** — human-readable names, not API model IDs.
5. **Integrations are undifferentiated** — providers, n8n, Slack, and webhooks all look equally “connectable”.
6. **Failures fall through to scripts** — there is no path that surfaces real provider errors.

## Reusable pieces (keep)

- Shell / navigation / theming (`components/shell.tsx`, `lib/config.ts`).
- Chat primitives: `Message`, `Bubble`, `MessageScroller`, `ChatTurn` layout.
- Knowledge Base upload UX, filters, table, preview modal.
- Preferences controls (provider/model selects, temperature, system prompt, toggles).
- Shared `Modal`, `Select`, `Toggle`, `Table`, `Filters`.
- Seed Forma knowledge content (useful default corpus after real indexing).

## Target split for shared foundation

- **Domain-independent**: provider adapters, chat/completions service, validation, rate limits, SSRF-safe fetch, webhook helper, document extract/chunk/retrieve interfaces.
- **Resolve-specific**: support system prompt defaults, playground wiring, knowledge citation UX, Forma seed docs, mock dashboard metrics, escalation copy.

## Risks for Vercel

- In-memory session stores do not survive cold starts or multi-instance routing — acceptable for a free demo if limits are documented and UI allows re-upload.
- PDF parsing and chunking must stay within serverless time/size budgets.
- Rate limiting without a shared store is best-effort per instance unless a free KV is added later.
