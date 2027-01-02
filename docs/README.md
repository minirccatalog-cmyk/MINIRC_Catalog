# Documentation index — MINI RC

Current implementation baseline: source revision after `bd13c34` (2027-01-02; includes fluid responsive & iOS Safari safe-area updates). Documentation lives alongside the project; changes must follow [AGENTS.md](../AGENTS.md).

| Topic | Document |
|---|---|
| Architecture / directory structure | [Architecture](architecture/ARCHITECTURE.md) |
| Catalog publication and read path | [Catalog Snapshot](data/CATALOG_SNAPSHOT.md) |
| Sheets and D1 data model | [Sheet schema](data/SHEET_SCHEMA.md) |
| Field-level reconciliation | [D1-first sync](data/D1_FIRST_FIELD_LEVEL_PLAN.md) |
| Hosting and service overview | [Cloudflare](operations/CLOUDFLARE_SETUP.md), [Vercel](operations/VERCEL_DEPLOY.md) |
| Store administration & sync | [Admin guide](operations/ADMIN_GUIDE.md), [Sync](operations/SYNC_ADMIN_SETUP.md) |
| Product and board media | [Product video](features/PRODUCT_VIDEO_ROLLOUT.md) |
| Shop map / directions | [Shop map](features/shop-map.md) |
| Performance and test results | [Performance](quality/PERFORMANCE.md), [Testing](quality/TESTING.md) |
| Initial design review (historical) | [Design options](../prototype/DESIGN_OPTIONS.md) |

`LocalConfig.gs.example` remains at its original location as an example, not an active deployment configuration. Historical documentation is not a source of current behavior. Service availability/quotas and deployment configuration are not verified by a local source audit.
