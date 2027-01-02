# MINI RC — current architecture

Baseline: source revision `edad655`, 2027-01-02.

## Components and repository layout

| Path | Responsibility |
|---|---|
| `src/` | Storefront Svelte 5, UI, catalog state, gallery, board, themes |
| `src/admin/` | Svelte 5 admin views: products, taxonomy, board, shop info, sync/media and admin list |
| `admin/index.html`, `index.html` | Separate Vite entry points |
| `api/` | Vercel functions for admin bridge and road-routing |
| `backend/` | Cloudflare Worker handlers, D1 schema/migrations, snapshot and revision cache, Rust merge/search source |
| `apps-script/` | Sheet mirror, catalog/board fallback and scheduled sync |
| `public/` | Public assets, generated catalog snapshot, compiled search WASM |
| `scripts/`, `.github/workflows/` | Snapshot publication automation |
| `tests/` | Node and browser regression tests |
| `prototype/` | Historical design exploration; not production runtime |
| `docs/` | Current documentation (see [index](../README.md)) |

## Data flow

- Admin writes normally go through Vercel to the Worker and D1; Apps Script enables the supported Sheet-backed fallback and sync. ImageKit handles images. Admin stays live rather than consuming the storefront snapshot.
- Storefront auto mode tries Worker KV JSON snapshot, then static catalog JSON on Vercel, then D1 catalog API, then Google Sheet. Forced D1/Sheet modes select their respective catalog source. Board has its own KV/API/Sheet read path. See [snapshot](../data/CATALOG_SNAPSHOT.md).
- Catalog data is filtered locally in Snapshot mode; server filtering is still available in API mode. Revision-based memoization and thumbnail loading reduce repetitive work.
- D1 and Sheet reconciliation uses stable IDs, field-level merge and scheduled/manual sync. See [data sync](../data/D1_FIRST_FIELD_LEVEL_PLAN.md).
- Public board supports announcements, new arrivals, promotions, videos, tutorials and technical posts. Site settings and shop resources are managed via Admin.
- Store location and routing load MapLibre only when needed. See [map](../features/shop-map.md).

## UX

Thai/English, Liquid Glass (default light, vivid `#e65b10` accent) and Obsidian (dark), vertical wipe View Transition on theme switch (`src/themeTransition.ts`, `0.56s`, shared with Admin, respects `prefers-reduced-motion`). UI motion uses a cohesive `cubic-bezier(0.22, 1, 0.36, 1)` ease-out curve (`0.22s–0.56s`) across drawers, popovers, selects, tabs, cards, and theme switches. Header contact trigger uses neutral surface with `MessagesSquare` icon while direct LINE buttons use `src/LineIcon.svelte`. Both Storefront and Admin use `viewport-fit=cover`, `100dvh`, `env(safe-area-inset-*)`, fluid `%`/`vw`/`clamp()` sizing, `overflow-x: clip`, and `16px` mobile form controls to prevent iOS Safari auto-zoom, overlap, or squeezing across narrow phones, tablets, laptops, and wide displays. Fixed desktop 5-column grid with mobile column selector, responsive wheel pagination, image/video gallery, pinned announcements and tab-scoped session restoration. Product name cards clamp to two lines. Catalog and contact-driven ordering are the current public workflow; no verified checkout or order-tracking module in this revision.

## Limits

Code describes intended behavior. Remote quotas, actual data freshness, deployment versions and runtime on real phones require separate verification.
