# Catalog and board snapshot

Current code: `src/catalogSnapshot.ts`, `src/App.svelte`, `backend/storefront-snapshot.js`, `backend/revision-cache.js`, `scripts/refresh-catalog-snapshot.mjs`.

## Catalog read path

Auto: Worker `/api/snapshot/catalog.json` (KV) → tracked `/catalog-snapshot.json` (Vercel) → existing `/api/catalog` → Google Sheet fallback. Static Vercel JSON is rejected if verification is older than 24h; snapshot loader has a 5-minute in-memory reuse window. Manual retry refreshes snapshot. Forced D1 or Sheet mode bypasses the catalog snapshot and uses that source. Board reads `/api/snapshot/board.json`, then board API, then Sheet as appropriate.

Published catalog snapshot includes revision, products, categories (parent), brands and categoryBrands. Filter/search/sort/spec facets run locally, with cached selection. >=901px uses 35 products/page; smaller screens use 36. Live fallback size defaults to 12 unless backend response sets pageSize. Worker snapshot reads KV without a D1 catalog query; normal local page changes do not fetch catalog again.

Board snapshot includes site/shopInfo/posts; expired posts are filtered when served. Worker publishing checks payload shape, computes ETag and skips unchanged content; catalog revision guard avoids an older D1 revision replacing a newer one. Cache headers vary with board expiry. Automatic writes and manual rebuild use the Worker snapshot flow.

## Publication and freshness

The Vercel static JSON redundancy is refreshed by `scripts/refresh-catalog-snapshot.mjs` and workflow `.github/workflows/catalog-snapshot.yml` at minutes 7 and 37 each hour, with manual dispatch. Unchanged revision/content can skip publication; heartbeat behavior is defined in the script. Workflow uses D1 revision/export or Sheet data as available and commits changed static JSON; Vercel deploys from repository. Scheduled execution and deployment may be delayed; data is eventually consistent. Admin's sync view offers “อัปเดตหน้าร้านทันที” for snapshot rebuilding.

## Local observation (2027-01-02)

Tracked static snapshot: revision 111, 2,006 products, 28 categories, 20 brands; 2,291,081 bytes raw / 284,085 bytes gzip (Python gzip level 6; `verifiedAt: 2027-01-02T08:47:37.575Z`). These are measured at the audit, not a permanent count or live network transfer measurement.

See [testing](../quality/TESTING.md) for validated local scenarios.
