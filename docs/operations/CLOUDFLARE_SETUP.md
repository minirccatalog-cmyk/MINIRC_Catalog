# Cloudflare service overview

Repository source configuration: `wrangler.jsonc`; Worker code: `backend/entry.js`, `backend/catalog-worker.js`.

Current architecture uses the dedicated MINI RC Worker, D1 for primary structured catalog/board data, KV for public snapshots, and ImageKit for product media. R2 was considered during initial development but is not the selected media/snapshot path in this revision. The source code includes image upload and management, not just the initial bootstrap.

Deployment and provider quota/account status must be checked separately by the owner; historical setup notes are superseded by this architecture. No provider credentials or live resource state are included. Do not activate paid services or modify the production database merely to update docs.

See [architecture](../architecture/ARCHITECTURE.md), [snapshot](../data/CATALOG_SNAPSHOT.md), [Vercel](VERCEL_DEPLOY.md).
