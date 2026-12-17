# Cloudflare deployment notes

Use the current official Next.js guide and OpenNext Cloudflare adapter:
https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/

The exact adapter commands and Wrangler config are version-sensitive. Install the currently recommended adapter following that guide rather than pinning an old adapter in this starter.

Set these secrets in the Cloudflare Worker environment:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- Optional provider keys

Set `NEXT_PUBLIC_SITE_URL` to the deployed origin if using the logout endpoint.

After deployment:
1. Test `/api/v1/health`.
2. Test login at `/admin/login`.
3. Confirm a non-admin account cannot access `/admin` data.
4. Confirm admin role access works.
5. Test product routes and search.
6. Run imports from a private GitHub Actions workflow or trusted local environment, not from a public endpoint.
7. Keep importer secrets out of client bundles and public build logs.
