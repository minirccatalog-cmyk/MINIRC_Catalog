# MINI RC – Architecture v0.1

## Source of truth
- Sheets stores all product/category/brand/specification/image metadata. Admin edits use server-side validated writes to Sheets; no direct D1 catalog writes from the browser.
- D1 stores a published projection, indexed by SKU, category, brand and status. Public API exposes published data only.
- ImageKit is the selected storage/CDN provider (ID minirccatalog). Store provider file ID and asset path, not binary data, in Sheets and D1. Admin uploads are authorized server-side; optimize WebP and thumbnail delivery. Keep the provider replaceable.
- Static site on Cloudflare Workers assets; API separated by /api routes. No checkout/payment.

## Synchronization
1. Installable edit/change trigger marks data dirty; debounce to batch edits. A scheduled reconciliation also checks missed imports, deletes and script changes.
2. Validate sheet snapshot: stable IDs, unique SKU, references, translated names, prices, and image keys. Fail closed on unexpected empty/invalid sheet. Maintain prior published revision.
3. Sync only changed/deleted rows by stable IDs and canonical content hashes; compare complete ID sets. Use an authenticated endpoint and idempotent job/revision identifier.
4. For ordinary edits, apply the validated delta atomically in a D1 transaction/batch to the current projection and bump its cache revision. Reserve full staged snapshots and atomic active-version switching for initial import, recovery or changes too large for a single batch. A full stage copies unchanged rows and consumes write quota, so do not use it for routine edits. Keep the prior good full snapshot briefly and prune.
5. Prevent overlapping jobs with lock; retry transient errors with bounded backoff; record counts/timestamps/errors to Sync_Log; do not mark successful until Sheets and D1 acknowledgments verified.
6. Invalidate catalog cache after successful publication; browser caches via ETag and versioned data. Serve latest published version if source is unavailable.

## Quota budget
- D1 Free: 5M read rows/day, 100K written rows/day, 500 MB per database. Index filters; paginate; cache public responses; avoid polling and full rewrites.
- ImageKit Free: 3 GB media storage and 20 GB monthly delivery bandwidth. Use compressed uploads, content-versioned paths, responsive URL transforms, thumbnails, lazy loading and bounded upload limits. Monitor storage and delivery quota. Avoid unnecessary variants and cache purges.
- Deletion: soft-hide product immediately after successful publication; delayed cleanup of unreferenced images only after reconciliation and admin review.
- Deploy only into the verified dedicated Cloudflare account. ImageKit API private key must be provided as a server-side secret, never exposed in a public frontend or committed.

## Security and reliability
Separate admin from public API. Identity-based authentication, explicit roles, server-side validation, origin restrictions, rate limits and audit records. Store secrets only in server-side environment/script properties. No secrets in git. Back up Sheet and verify restore before enabling destructive operations.

## UI
 Thai fallback; browser Thai/English detection, persistent user choice; accessible keyboard controls; mobile-first filters; category-specific attributes; product cards and detail gallery. Display price only, no cart. Demo data clearly labelled.
