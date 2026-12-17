# D1-first catalog
Authenticated Admin CRUD goes through Vercel to the Worker. D1 changes enqueue mirror events. Apply backend/migration_003_d1_first.sql once before switching the Worker. Keep the same headless Apps Script deployment ID and installed edit/change/timer triggers. The timer or first authenticated request provisions the Worker credential.

Manual and scheduled exports reconcile changed D1 rows against Sheets. Direct Sheet edits require an import preview and confirmation. Review deletions and refresh stale previews. Rust/Wasm compares field clocks when both changes are attributable. Sheet timestamps reflect edit trigger execution. Missing history cannot establish true edit order. Avoid editing during sync because interactive edits are outside the script lock.

Verify with node tests/d1-integration.mjs and node tests/field-lww-merge.mjs. Before rollback preserve pending D1 events and reconcile Sheet differences before enabling any legacy snapshot writer.
