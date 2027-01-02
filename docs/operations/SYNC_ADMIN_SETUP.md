# Admin, sync and media operation overview

Current UI: `src/admin/AdminApp.svelte`, `ProductsView.svelte`, `SyncMediaView.svelte`; service logic in backend and Apps Script.

D1 is primary; Sheet is mirror/fallback. Scheduled reconciliation is hourly in code. Admin sync view shows revision/status and pending-backup countdown; actual trigger timing depends on the deployed configuration. It offers immediate product/board backup and storefront snapshot rebuild. Auto/D1/Sheet selection determines storefront catalog data source (default auto). Forced selection is deliberately different from automatic failover.

Product image uploads use browser WebP compression (current ProductsView calls 1400px, quality 0.82), then ImageKit; actual bytes depend on image content. Old Economy/Balanced/High profile numbers do not describe this current Svelte product view. Board/hero upload code has its own handling. Existing media and database records are distinct; verify image lifecycle when deleting products.

Direct Sheet changes and pending mirror data require reconciliation. Review backup/import results before any destructive action. Deployment configuration and live service health are not verified by this document.

See [admin guide](ADMIN_GUIDE.md), [schema](../data/SHEET_SCHEMA.md), [reconciliation](../data/D1_FIRST_FIELD_LEVEL_PLAN.md).
