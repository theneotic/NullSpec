# SpecGrid — Global & India Smartphone Comparison Platform

A Next.js + TypeScript frontend and server API starter, backed by Supabase/PostgreSQL and designed for Cloudflare deployment. Includes a bulk TechAPI importer, normalized phone/variant schema, admin review workflow, comparison UI, price/benchmark adapters, and deployment guidance.

## Important data/licensing notes

- TechAPI data is distributed under CC BY-SA 4.0 according to its repository. Attribute the source and review the share-alike obligations before redistributing or combining it with proprietary datasets. This project stores source attribution and source URLs per imported record; it does **not** grant you rights beyond the upstream licence.
- Provider availability, endpoint paths, dataset structure, quotas, and commercial terms can change. The TechAPI importer is deliberately defensive: it discovers files from the provider's live manifests instead of assuming a fixed per-brand URL layout.
- MobileAPI and CARDMARK adapters are optional. Do not enable them until you have obtained keys and confirmed the current plan permits your intended use.
- Amazon, Flipkart, eBay, Walmart, and other retailer APIs are not enabled by default. Add only authorized affiliate/product feeds and follow each provider's image, price display, attribution, caching, and refresh rules.
- No scraper or anti-bot bypass is included.
- Demo phone data is illustrative UI content, not verified current product data.

## 1. Requirements

- Node.js 20.11+ (Node 22 recommended)
- npm
- A Supabase project
- Cloudflare account for deployment (Workers/OpenNext or Pages adapter depending on your chosen deployment path)

## 2. Install

```bash
npm install
cp .env.example .env.local
```

Fill in Supabase values. Never expose `SUPABASE_SERVICE_ROLE_KEY` in a browser or a `NEXT_PUBLIC_` variable.

## 3. Database

Open Supabase Dashboard → SQL Editor and run:

1. `supabase/migrations/0001_initial_schema.sql`
2. `supabase/migrations/0002_admin_access.sql`
3. `supabase/migrations/0003_hardening.sql`
4. `supabase/migrations/0004_v6_platform.sql`

> **Lockfile & CI:** Commit `package-lock.json` and use `npm ci` in CI/deployment pipelines. Run `npm test && npm run lint && npm run typecheck && npm run build` before pushing.

Then create an admin user directly in **Supabase Authentication → Users** (keep public email sign-ups **disabled** in Supabase Auth settings, and enable MFA on your admin account). Sign in at `/admin/login`. In the SQL editor, grant admin:

```sql
insert into public.user_roles (user_id, role)
select id, 'admin' from auth.users where email = 'YOUR_ADMIN_EMAIL'
on conflict (user_id) do update set role = 'admin';
```

The admin dashboard requires an authenticated Supabase user with the `admin` role. Session cookies are refreshed by middleware. The service-role key is used only in server-side code. Add and test additional admin write endpoints before enabling data editing.

## 4. Import TechAPI data

The importer reads the public TechAPI manifest and recursively discovers JSON data files. Start with a small test:

```bash
IMPORT_MAX_RECORDS=100 npm run import:techapi
```

Then a full import:

```bash
npm run import:techapi
```

The importer needs `SUPABASE_SERVICE_ROLE_KEY` and runs from your trusted local machine or a private CI job. It uses upserts, records provider attribution, and does not delete missing records. Review the actual provider manifest and licence before running large imports.

If the upstream schema changes, inspect a sample JSON record and adjust `scripts/import-techapi.ts`'s `normalizeRecord()` function. The importer intentionally stores raw provider JSON in `source_payload` so you can improve mappings without losing source information.

## 5. Run locally

```bash
npm run dev
```

Open http://localhost:3000.

Useful routes:
- `/` — homepage
- `/compare` — comparison workspace
- `/phones/[slug]` — phone details
- `/admin` — admin review dashboard
- `/api/v1/phones` — phone listing/search
- `/api/v1/compare?phones=slug-a,slug-b` — comparison JSON
- `/api/v1/health` — health check

## 6. Cloudflare deployment

For a Next.js app, use the currently supported OpenNext Cloudflare adapter. The Cloudflare Next.js deployment integration changes over time; follow its current official guide rather than copying an old Pages recipe:

https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/

Typical setup:
1. Push the project to a private GitHub repository.
2. Install/configure the Cloudflare OpenNext adapter using the current official instructions.
3. Add environment variables/secrets in Cloudflare dashboard.
4. Deploy to a Worker.
5. Keep Supabase service role secret server-side only.
6. Configure a custom domain and test API routes, auth cookies, image loading, and server-side database access.

Do not assume every Next.js feature is supported by every Cloudflare runtime mode. Verify compatibility for the adapter version you deploy.

## 7. Free-tier reality

This starter can be developed at zero cost, but "free forever" is not guaranteed:
- Supabase free projects have storage, database, egress, and inactivity limits.
- Cloudflare Workers/R2 have quotas and fair-use terms.
- Public dataset availability is not an uptime guarantee.
- Retailer pricing APIs may require affiliate approval or qualifying sales.
- Global real-time prices cannot realistically be guaranteed for free.

Cache public catalogue data, rate-limit search, run imports in batches, and monitor quotas.

## 8. Production checklist

- [ ] Confirm TechAPI current licence and attribution requirements.
- [ ] Confirm every secondary provider's current API quota and commercial rights.
- [ ] Add RLS policies and test as anon, authenticated, and admin users.
- [ ] Add admin user and test role protection.
- [ ] Set up backups/export of the database.
- [ ] Add monitoring and import failure alerts.
- [ ] Add a price freshness policy (e.g. stale after 24–48 hours, depending on retailer terms).
- [ ] Add currency-rate timestamps.
- [ ] Do not display null/missing specifications as zero.
- [ ] Add source and last-verified labels to product pages.
- [ ] Review privacy, cookie, consumer protection, and affiliate disclosures for target countries.

## API integrations

- TechAPI: public JSON dataset; importer discovers manifests at `TECHAPI_BASE_URL`.
- Frankfurter: `GET https://api.frankfurter.dev/v2/rates?base=USD&quotes=EUR,GBP,INR`; no key advertised. Reference rates only, not retailer checkout rates.
- MobileAPI: optional bearer-key adapter in `lib/providers/mobileapi.ts`; verify exact current paths and plan in its documentation before enabling.
- CARDMARK: optional API-key adapter in `lib/providers/cardmark.ts`; verify current endpoints and usage terms before enabling.
- Retailers: implement separate authorized adapters only after approval. Do not scrape or bypass restrictions.

## License

Application scaffold: MIT. This does not change or supersede the licences of imported datasets, images, or external provider content.
