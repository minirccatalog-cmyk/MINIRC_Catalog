# Performance — targets and observations

Current implementation (2027-01-02, `58d2982`): Svelte 5/Vite 6, Rust/WASM fuzzy search and field merge, Snapshot client-side pagination 35 desktop/36 mobile, API fallback default 12, lazy responsive images, cached selections/revisions, debounced queries, abort stale requests. Render profile lite is selected based on reduced motion, saveData, memory/CPU capability; animation and 120 Hz are engineering goals, not guarantees.

MapLibre and its worker are lazy-loaded on location page. Avoid large new effects or dependencies in initial storefront. ImageKit delivers responsive thumbnails; product upload compression current max 1400px, quality 0.82. UI transitions stay GPU-friendly (`transform`, `opacity`, `clip-path`, `border-color`, `background-color`) with `cubic-bezier(0.22, 1, 0.36, 1)` pacing (`0.22s–0.56s`) and disable under `prefers-reduced-motion`. Keep web performance and device compatibility ahead of decorative effects.

## Audit build measurements (local)

| Asset | Raw | Gzip |
|---|---:|---:|
| catalog JS | 154.27 KB | 52.69 KB |
| shared app controls JS | 75.46 KB | 27.87 KB |
| admin JS | 84.64 KB | 24.40 KB |
| catalog CSS | 115.69 KB | 20.85 KB |
| MapLibre JS (lazy) | 1,045.55 KB | 278.32 KB |

Snapshots: local static 2.29 MB raw, ~284 KB gzip; see [snapshot](../data/CATALOG_SNAPSHOT.md). Local fuzzy WASM test: 2,029 bytes, 1,500 items in 4.31 ms; merge WASM 317 bytes, 100,000 decisions in 8.33 ms (decision only, not network or full synchronization). Actual timings depend on hardware.

Build: 0 errors, 37 warnings in 7 files, large MapLibre chunk warning. See [testing](TESTING.md). Real iPhone/low-end device 120fps loading and sustained frame performance not verified.
