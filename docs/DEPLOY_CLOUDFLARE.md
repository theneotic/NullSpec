# SpecGrid — Cloudflare & OpenNext Deployment Notes

Use the official Next.js guide and OpenNext Cloudflare adapter:
https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/

The exact adapter commands and Wrangler config are version-sensitive. Follow the current OpenNext Cloudflare guide rather than pinning an outdated adapter.

## Worker Secrets & Environment Variables

Set these secrets in the Cloudflare Worker environment (`wrangler secret put`):
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (server-side only, never `NEXT_PUBLIC_`)
- Optional provider keys (`TECHAPI_BASE_URL`, `MOBILEAPI_KEY`, `AMAZON_CREATORS_*`, `FLIPKART_AFFILIATE_*`)

Set `NEXT_PUBLIC_SITE_URL` to your deployed origin (used for `metadataBase`, `sitemap.xml`, and `303` logout redirects).

## Incremental Cache Notes

- Bind a Cloudflare R2 bucket or KV namespace for OpenNext incremental static regeneration (ISR) if caching `/`, `/brands`, and `/phones/[slug]` across Worker isolates.
- API routes under `/api/v1/*` emit `Cache-Control: public, s-maxage=120, stale-while-revalidate=300` (except `/api/v1/health` which is `no-store`).

## Post-Deploy Verification Checklist

1. Test `GET /api/v1/health` returns `200 { ok: true, db: "connected" }`.
2. Test `GET /api/v1/phones` and `GET /api/v1/compare?phones=...&currency=INR`.
3. Test admin login at `/admin/login` and verify a non-admin account receives `403` on `/api/admin/*`.
4. Confirm admin verification/publish toggles log to `public.admin_audit_log`.
5. Run imports (`npm run import:techapi`, `npm run sync:benchmarks`, `npm run sync:prices`) only from private GitHub Actions or trusted local environments.
