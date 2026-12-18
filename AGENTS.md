# SpecGrid (NullSpec) — AI Agent Instructions

When you clone this repository, follow these instructions to work with **SpecGrid** (Next.js 15 App Router, React 19, TypeScript strict, Supabase/PostgreSQL).

## 1. Quick Start
- Install dependencies: `npm ci` (or `npm install`)
- Verify locally before any push:
  ```bash
  npm test && npm run lint && npm run typecheck && npm run build
  ```

## 2. Environment & Secrets (Non-Negotiable)
- **Never** read, print, commit, or bake `.env*`, `.dev.vars`, or real API keys into code, docs, or git history.
- **Never** expose `SUPABASE_SERVICE_ROLE_KEY` in client bundles or `NEXT_PUBLIC_*` variables.
- Required environment variables (set in `.env.local` or deployment secrets, never committed):
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
  - `SUPABASE_SERVICE_ROLE_KEY` (server/scripts only)
  - `NEXT_PUBLIC_SITE_URL` (optional; falls back to `VERCEL_URL` / localhost)

## 3. Database & Supabase Migrations
- Migrations live in `supabase/migrations/` (`0001` through `0004_v6_platform.sql`).
- **Additive, idempotent SQL only:** Never rewrite applied migration history (`0001`–`0004`). Add new changes as `0005_*.sql` with commented rollback SQL.
- **Never** run migrations or data imports against a production Supabase database without explicit user confirmation.
- Public read routes must query `phones_public` and `phone_sources_public` views (which omit `source_payload` / `raw_payload`).

## 4. Data Pipeline & Scripts
- Bulk import (TechAPI): `IMPORT_MAX_RECORDS=100 npm run import:techapi`
- Benchmarks sync: `npm run sync:benchmarks`
- MobileAPI enrichment (quota-guarded): `npm run enrich:mobileapi`
- Retailer prices sync: `npm run sync:prices`
- Keep retailer adapters modular and disabled until credentials/approvals are present. Never scrape or bypass anti-bot protections.

## 5. Git & Commit Rules
- Always commit using the repository owner's git identity (`theneotic` / `theneotic@users.noreply.github.com`), never as an AI or assistant.
- Keep commits focused and verify `npm test && npm run lint && npm run typecheck && npm run build` passes before pushing.
