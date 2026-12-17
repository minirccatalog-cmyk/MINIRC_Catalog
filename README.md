# MINI RC Catalog

Bilingual RC product catalog. Thai by default, browser locale detection and persisted language selection. No cart, checkout, user account or payment processing.

## Architecture
Google Sheets is the sole source of truth. Apps Script publishes validated versions to Cloudflare Worker API and D1, a read-only projection for public catalog queries. ImageKit stores and serves optimized product images (ID minirccatalog). The private Admin UI writes through to Sheets and uploads images via authenticated API. Cloudflare Static Assets serves the frontend.

## Current phase
Phase 3 Admin and Sheet Sync are implemented and locally tested. The dedicated Google Sheet now has Products, Categories, Brands, Specifications, Product_Images, Settings and Sync_Log; initial categories are present and no demonstration products have been written. The Apps Script project is bound to the sheet and deployed owner-only. Worker and assets deployed to https://minirc-api.minirc-catalog.workers.dev; HTTPS verified: public catalog HTTP 200, internal unauthenticated request HTTP 401, authenticated status OK. Worker secrets are set. Live Sync, trigger authorisation and provider upload are pending. Demo products appear only in Vite development mode.

Run `npm install`, then `npm run dev -- --port 5178 --strictPort` and open http://127.0.0.1:5178/. `npm run build`, `node tests/catalog-api.mjs` and `node tests/catalog-smoke.mjs` (dev server running, Chrome installed) verify the phase. See docs/PERFORMANCE.md for the high-refresh goal and limitations.

- docs/ARCHITECTURE.md: data, sync and quota plan
- docs/SHEET_SCHEMA.md: proposed tab structure
- backend/schema.sql: initial D1 projection migration
- prototype/: visual design comparison

## Account isolation
Repository origin: https://github.com/minirccatalog-cmyk/MINIRC_Catalog.git
Use only dedicated MINI RC Cloudflare account and Google account. Do not change global Git identity or existing Cloudflare CLI login. Never commit credentials, local G-mail.txt, API tokens or real secrets. Verify repository visibility before first push.
