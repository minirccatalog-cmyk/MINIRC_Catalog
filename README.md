# MINI RC Catalog

Bilingual RC product catalog (Thai default, browser locale detection, persisted language selection) with LINE cart order links, order tracking, and an Admin console built from this repository and deployed on Vercel + Cloudflare Workers/D1.

## Architecture
- **Authoritative Storefront & Admin CRUD**: Cloudflare D1 (`CATALOG_AUTHORITY=d1`) via Worker `minirc-api`.
- **Admin UI (`/admin`)**: Standalone Vercel build using Google Identity Services sign-in and server-side owner validation (`api/admin.js`). Admin product CRUD and Order Management (`admin/orders.js`) go through Vercel to the Worker D1 RPC endpoint.
- **LINE Cart & Order Tracking**: Customers add items to a local cart, generate an order link to paste into LINE chat, and track order status/tracking number via `/api/orders/status` (no online payment gateway).
- **Google Sheets Mirror & Order Archive**: Headless Google Apps Script (`apps-script/`) handles hourly (`everyHours(1)`) and manual `D1 → Sheet` catalog reconciliation (field-level LWW merge via Rust/WASM), previewed Sheet imports, and order archival (`OrderArchive.gs`).
- **Media**: ImageKit stores compressed WebP product images uploaded server-side via the Worker.

## Development & Tests
1. `npm install`
2. `npm run dev -- --port 5178 --strictPort`
   - Catalog: `http://127.0.0.1:5178/`
   - Admin (local demo mock): `http://127.0.0.1:5178/admin/`
3. `npm run build`
4. Node tests:
   - `node tests/vercel-admin-api.mjs`
   - `node tests/gas-bridge.mjs`
   - `node tests/catalog-api.mjs`
   - `node tests/sync-api.mjs`
   - `node tests/d1-integration.mjs`
   - `node tests/field-lww-merge.mjs`
   - `node tests/orders.mjs`
5. Playwright browser smoke tests (require Chrome and local server):
   - Dev server (`5178`): `catalog-smoke.mjs`, `catalog-contact.mjs`, `catalog-navigation.mjs`, `admin-smoke.mjs`, `admin-draft-reorder.mjs`
   - Preview server (`4178`): `catalog-gallery.mjs`

Deployment: [docs/VERCEL_DEPLOY.md](docs/VERCEL_DEPLOY.md), [docs/D1_FIRST_FIELD_LEVEL_PLAN.md](docs/D1_FIRST_FIELD_LEVEL_PLAN.md), [docs/SYNC_ADMIN_SETUP.md](docs/SYNC_ADMIN_SETUP.md). Performance target: [docs/PERFORMANCE.md](docs/PERFORMANCE.md).

Account isolation: use `minirc.catalog@gmail.com` for Cloudflare (`--profile minirc-catalog`), Google Sheets / Apps Script, and ImageKit. Keep local credentials and bindings out of Git.
