# MINI RC Catalog

Bilingual RC product catalog, Thai default, browser locale detection and persisted language selection. No cart, checkout or payment processing. Both the Catalog and Admin frontends are built from this repository and deployed on one Vercel project.

## Architecture
Google Sheets is the authoritative source. The Vercel Admin uses Google sign-in and server-side owner validation. Vercel's protected API signs requests to a headless Google Apps Script endpoint which performs admin CRUD on Sheets and invokes the Cloudflare Worker Sync API. The Worker projects validated catalog records into D1, and ImageKit stores optimized WebP images. Vercel proxies only the public catalog API to Cloudflare. No secrets are exposed to the browser.

## Current migration
Cloudflare API and real Sheets Sync are live; first revision includes 13 initial categories. Admin UI has been migrated from Apps Script to Vercel as a standalone multipage build. Headless Apps Script deployment rejects unsigned calls. The new Vercel Admin requires Google OAuth client ID, protected Vercel environment variables and shared bridge secret in Script Properties before live login can be verified. The legacy owner-only Apps Script deployment is kept temporarily until the new Admin is verified. No demonstration products are published.

Run npm install, then npm run dev -- --port 5178 --strictPort. Catalog: http://127.0.0.1:5178/. Admin mock: http://127.0.0.1:5178/admin/. Local mock data is separate from production. Run npm run build and node tests/vercel-admin-api.mjs, node tests/gas-bridge.mjs, node tests/catalog-api.mjs, node tests/sync-api.mjs; browser smoke tests require dev server and Chrome.

Deployment: docs/VERCEL_DEPLOY.md. Performance target and limitations: docs/PERFORMANCE.md. Account isolation: use only dedicated MINI RC Cloudflare and Google accounts. Keep local credentials and bindings out of Git.
