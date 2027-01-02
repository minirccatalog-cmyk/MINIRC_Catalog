# Test guide and current audit results

42 tracked .mjs test files at source revision `58d2982`. Tests are independent scripts (not a single npm test runner). Inspect each test's setup before running; mock services and use local demo/preview where appropriate. Several legacy tests assume old UI. Do not test against live data by default.

## Local build and representative tests

```sh
npm run build
node tests/pagination.mjs
node tests/fuzzy-search.mjs
node tests/field-lww-merge.mjs
node tests/storefront-snapshot.mjs
npm run preview -- --port 4178 --strictPort
```

Run browser tests in a second terminal, e.g. `node tests/mobile-layout.mjs`, `node tests/product-card-title.mjs`, `node tests/wheel-pagination.mjs`. Some use installed Windows Chrome paths and WebKit. Other tests expect port 5178 (dev) or their own documented URL; check the script. Admin demo assumptions are outdated and Vite alone does not guarantee functional Admin.

## Audit 2027-01-02

| Check | Result |
|---|---|
| npm run build | PASS; Svelte 0 errors, 37 warnings in 7 files; MapLibre chunk warning |
| pagination / fuzzy-search / field-lww-merge / storefront-snapshot | PASS |
| mobile-layout / product-card-title / wheel-pagination | PASS |
| catalog-session-pinned | Original failed at exact brand locator; temporary in-memory whitespace-tolerant locator passed Chromium and WebKit, source test not changed |
| catalog-snapshot-browser | Original failed waiting for legacy Next page control |
| catalog-performance-browser | Original failed expecting removed theme cycle |
| Admin local | Page loaded, full admin demo not available without appropriate API setup; CRUD not tested |

Only these checks were run during that audit. Production, Sheet live sync, real ImageKit upload, real phones, and remaining tests have not been verified here. Test results are historical observations, not a promise about future revisions. Update relevant test and doc when implementation changes.
