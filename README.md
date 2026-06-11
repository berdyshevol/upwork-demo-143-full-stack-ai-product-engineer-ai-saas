# RegDocs AI — secure document-intelligence portal (demo)

## Live demo

https://upwork-demo-143-full-stack-ai-produ.vercel.app

A demo prototype built for an Upwork job posting: a secure AI platform for regulated
organizations with document analysis, a RAG knowledge base, structured AI workflows, and
downloadable business outputs.

## What it demonstrates

- **Login + RBAC** — demo accounts `analyst@demo.com` / `admin@demo.com` (password
  `demo123`), HMAC-signed httpOnly session cookie, middleware-gated routes, and a
  server-enforced admin-only dashboard.
- **Document upload & analysis** — PDF / DOCX / XLSX / TXT parsed server-side
  (pdf-parse, mammoth, SheetJS) into citable chunks. Uploads stay in the visitor's own
  browser storage: per-visitor data separation, nothing persists on the server.
- **RAG knowledge base with citations** — 3 seeded compliance documents (AML policy,
  vendor MSA, SOC 2 controls register); questions are answered strictly from retrieved
  chunks with numbered citations. Retrieval is a transparent lexical TF-IDF scorer in the
  demo; production swaps in pgvector + embeddings behind the same interface.
- **Structured AI workflow** — "Run compliance review" produces schema-validated findings
  (severity / finding / citation / recommendation) via the Vercel AI SDK's
  `generateObject`.
- **PDF, Word, and Excel report generation** — server route handlers stream real branded
  files built with pdf-lib, docx, and exceljs.
- **Admin dashboard + audit trail** — users, knowledge-base stats, and login / upload /
  query / workflow / export events.
- **BYOK (bring your own key)** — Anthropic / OpenAI / Google via the Vercel AI SDK.
  The key lives only in the visitor's localStorage and calls go browser → provider.
  Without a key, the demo runs fully in deterministic mock mode (no external calls).

## Run locally

```bash
pnpm install
pnpm dev          # http://localhost:3000
pnpm test         # Playwright acceptance tests (12)
```

## What changes for the production build

Postgres + pgvector behind row-level security for multi-tenant isolation, object storage
with tenant-prefixed keys and signed URLs for source files, SSO (SAML/OIDC) instead of
demo accounts, an append-only audit table, encrypted secrets management, and CI with the
same acceptance-test discipline.
