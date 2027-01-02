# D1-first field-level reconciliation (current behavior)

Source: `backend/mirror.js`, `backend/sync-worker.js`, `backend/rust-merge/`, `apps-script/Mirror.gs`, `BoardSync.gs`.

- Admin product/catalog changes normally write D1 and record mirror events; Sheet fallback supports edits when D1 is unavailable.
- Scheduled Apps Script reconciliation runs hourly in code. It attempts board synchronization and then reconciles the catalog: dirty Sheet data is merged toward D1; otherwise D1 changes are exported. Manual sync/import preview and confirmation are supported by server functions; UI exposes backup and snapshot rebuild actions.
- Field clocks and content hashes identify changes. Rust/WASM compares decisions with JS fallback. Missing history cannot prove precise edit order; review ambiguity and conflicts. Board and settings have separate sync paths.
- Admin list data has its own Sheet backup/fallback (migration 013 and AdminEmails.gs).
- Product deletion and media lifecycle are separate operations; do not assume original media will be deleted automatically.
- Migration files are historical schema evolution, not instructions to rerun on the live database. Verify consistency and obtain approval before any destructive/bulk data operation.

See [schema](SHEET_SCHEMA.md), [admin sync](../operations/SYNC_ADMIN_SETUP.md), and [testing](../quality/TESTING.md).
