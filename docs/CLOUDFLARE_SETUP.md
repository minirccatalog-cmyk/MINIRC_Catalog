# Cloudflare setup status — 2026-12-17

- Dedicated account verified: a1cc4c36037f406767faf691c2334848
- Named local Wrangler profile: minirc-catalog, activated for project root only.
- Default Wrangler profile unchanged. Always pin account_id in wrangler.jsonc; do not use an inherited CLOUDFLARE_API_TOKEN.
- D1: minirc-db, APAC region, ID 0078f94c-659c-4cd9-af60-88b9312d4c91.
- Initial backend/schema.sql applied: 14 statements, 7 application tables, revision 0, no active catalog version, no real product records.
- Readback confirmed successful. Database size approximately 90 KB.
- R2: account requires owner activation before creating minirc-images; API returned code 10042. Do not activate billing automatically. Standard free tier preferred; overage charges possible.
- Worker/website: not yet deployed. Google Sheet: not yet modified. Git: not pushed pending repository visibility decision.

## Storage pivot
ImageKit selected instead of R2. Account ID: minirccatalog; public endpoint https://ik.imagekit.io/minirccatalog. Updated Wrangler public variables, Sheet setup headers, and D1 image provider columns. Migration 002 applied and readback verified. API secret not configured; upload/delete not tested. R2 activation is no longer required for this project.

## ImageKit credential setup — completed
Worker minirc-api bootstrap deployed with workers.dev and preview URLs disabled, no routes. ImageKit read-only API authentication verified (HTTP 200). IMAGEKIT_PRIVATE_KEY stored in Cloudflare Worker Secrets and secret name verified; no credential value recorded in this document. Local credential source is ignored in Git; it should be removed or relocated securely by the owner. Runtime upload/delete integration not implemented or tested yet.
