# Shop map and directions

Current implementation: `src/ShopResources.svelte`, `src/ShopMap.svelte`, `src/shopMapLocation.ts`, `src/shopRoute.ts`, `src/shop-map.css`, `api/shop-route.js`.

MapLibre GL and its worker are loaded on demand on the shop location page; theme follows Liquid Glass/Obsidian. Basemap provider is CARTO (`basemaps.cartocdn.com` positron/dark-matter GL styles); map attribution is displayed. The location and contact details are managed through shop info. Valid map coordinates are selected by the resolver; if an interactive map is unavailable, the UI offers Google Maps fallback.

Location access is user initiated. Road routing uses the Vercel function and Geoapify when available. The route is an estimated road-network route, not live traffic. If unavailable, distinguish straight-line distance from driving distance and retain the Google Maps directions link. Location and route display are conditional on browser permission, mapping service availability and compatible hardware.

The original Mapcn-inspired design is historical (upstream [Mapcn](https://github.com/AnmolSaini16/mapcn), original registry [Mapcn map](https://mapcn.dev/r/map.json); the prior documented adaptation was MIT-licensed); current runtime is Svelte/MapLibre, not `src/mapcn.tsx`. Tests: `tests/shop-resources.mjs`, `tests/shop-route-api.mjs` (mocked), `tests/shop-map-live.mjs` (requires external service; run only when intended).

See [admin guide](../operations/ADMIN_GUIDE.md) and [testing](../quality/TESTING.md).
