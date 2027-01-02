# Vercel deployment — catalog + admin

Current repository uses Vite 6 and Svelte 5. `vite.config.ts` builds two entries: `index.html` (storefront) and `admin/index.html` (admin); output `dist/`. `vercel.json` defines deployment routing and `api/` contains server functions for admin integration and road routing.

Build command: `npm run build` (Svelte type/check diagnostics then Vite). Production host: https://minirc-catalog.vercel.app/. The separate Cloudflare Worker and headless Apps Script back the application. The repository has deployment configuration but this document does not assert that individual deployed revisions are current.

## Release checks

- Review changed frontend, admin, backend, data contract and accompanying docs.
- Run the local build and relevant tests. When backend changes are needed, coordinate dependent services before frontend rollout; do not deploy solely because a doc changed unless requested.
- Verify actual production release and user-facing behavior separately after an authorized deployment.
- Keep service-specific settings outside repository examples; owner-managed integrations must be available for real admin and road-routing tests.

See [testing](../quality/TESTING.md), [Cloudflare](CLOUDFLARE_SETUP.md), [sync](SYNC_ADMIN_SETUP.md).
