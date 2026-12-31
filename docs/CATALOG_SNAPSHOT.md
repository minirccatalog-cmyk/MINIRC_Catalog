# Catalog snapshot
The public storefront fetches /catalog-snapshot.json from the Vercel deployment. Only published products under published categories are included. The file contains public display fields, not admin records. Search, video/stock/price/brand/category/spec filters and pagination are evaluated in the browser. Mobile uses 36 items/page and desktop 48. Product images remain lazily loaded from their existing hosts.

If the file is absent, invalid, older than 24 hours or times out, the existing D1 API and Google Sheet fallback are used with their original 12 items/page. Board/site settings and Admin continue to use their existing backend. Refreshing a browser page can retrieve a newer static file; an open session rechecks the snapshot on subsequent interactions after the five-minute in-memory TTL.

## Publishing
- Local: `node scripts/refresh-catalog-snapshot.mjs`, then commit the public JSON and push main.
- GitHub Actions: Refresh catalog snapshot runs at minutes 7 and 37 of each hour; can also be started manually.
- The D1 revision check reads only catalog_state. A full public export is requested when the revision changes, or when switching from Sheet to D1. If D1 is unavailable the generator reads the Sheet public snapshot. No new secrets are required.
- Unchanged content does not trigger a deployment, except for a verification timestamp heartbeat at most every twelve hours. On failure the previous tracked snapshot stays intact.
- Vercel must accept automated pushes from the workflow for scheduled updates to appear in production. If a GitHub Actions commit is rejected by Vercel, use the manual publishing method or configure the Vercel deployment integration.
- Product changes are eventually consistent on the storefront (typically up to one scheduled interval plus build/deploy time; CI schedules can be delayed). The Admin remains live. This is not a replacement for D1/Sheet synchronization.
- If the snapshot is not verified for 24 hours, the storefront uses the existing live fallback. Snapshot storage, transfer and CI/deployment usage still apply.
