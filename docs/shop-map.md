# Shop map

- The map component is a trimmed, adapted MIT-licensed copy of the Mapcn registry (https://mapcn.dev/r/map.json; upstream https://github.com/AnmolSaini16/mapcn). The original MIT notice is retained in src/mapcn.tsx. Plain CSS replaces the registry's Tailwind utilities.
- MapLibre GL and its worker are lazy-loaded only on the location page. The worker is emitted by Vite and served from our own origin. Light = OpenFreeMap Positron, dark = OpenFreeMap Dark. OpenFreeMap public instance: https://openfreemap.org/ ; attribution is shown by MapLibre.
- Default pin: 13.8799943, 100.6342099 (latitude, longitude), matching the Mini RC Shop name, Supalai address and phone ending 1129 in https://rentechdigital.com/smartscraper/business-report-details/thailand/list-of-hobby-stores-in-bangkok. The existing Google Maps destination place ID is ChIJyZbEQL6C4jARchg9jAin6a4. Explicit coordinates in admin map URLs take precedence. Unknown locations use the prior Google Maps embed instead of guessing a pin.
- Browser geolocation is requested only when the location control is pressed. The coordinates are sent in a POST to /api/shop-route and passed to Geoapify for a driving-route calculation; our function does not store them. The real route is displayed as a polyline, with Geoapify estimated time/distance and attribution. When routing is unavailable, the map shows explicitly labelled straight-line distance and the original Google Maps link.
- Map loading failure or unsupported graphics hardware provides a Google Maps fallback. Fullscreen, zoom, locate, shop recenter and theme switch are implemented in the location component.
- Run tests/shop-resources.mjs (mock basemap for reproducible controls and navigation) and tests/shop-map-live.mjs (actual OpenFreeMap tiles; external network required). Set MINIRC_QA_URL to the running local app.

## Activate road routing

1. Create a free project at https://myprojects.geoapify.com/ (commercial use permitted within 3,000 daily credits and required attribution; see https://www.geoapify.com/pricing/).
2. In the Vercel project Settings > Environment Variables, add GEOAPIFY_API_KEY with the project's API key for Production. Do not commit the key or prefix it with VITE_. Redeploy.
3. On the location page, press the location control and allow location access. It should show the orange road route, driving distance, estimated travel time, and Geoapify attribution.
4. Without a key or when Geoapify is unavailable, the map still works with straight-line distance and Google Maps directions. The server endpoint currently supports the known MINI RC store pin only; update STORE in api/shop-route.js if the shop moves, to match the map pin.

The route is a road-network estimate, not live traffic. Unit tests mock the vendor response; browser regression tests mock /api/shop-route. Actual routing requires the production key. Run node tests/shop-route-api.mjs for endpoint validation.