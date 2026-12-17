# Performance targets (PC / mobile)
Owner asks for smooth high-refresh UI including 120 Hz. 120 FPS is an engineering goal on capable displays, not a guaranteed FPS on every browser, OS or device. 8.33 ms total frame budget at 120 Hz; test real devices using browser performance tooling, frame interval distribution and dropped frames (60 Hz baseline is 16.67 ms). Respect reduced-motion preferences and browser power modes.
- Shared React UI with a light industrial theme and dark performance theme; CSS variables, no duplicate DOM.
- Paginated API (12 items/page), indexed query and debounced search, cancel stale requests; finite DOM.
- Use CSS compositor-friendly transform/opacity for motion, avoid forced layout and recurring JS animation loops. Image area containment; lazy-load real images, reserve aspect ratio and request appropriate ImageKit transformation.
- Demo sprite is 89,076 bytes (nine fictional packshots); production images are individual optimized files with responsive thumbnails.
- Admin image compression: target Balanced WebP up to 1600 px, 80–150 KB target adaptive; Economy/High Quality optional. Use browser image processing asynchronously (Web Worker if measurement shows main-thread blocking), validate and show preview before upload.
- Rust/WASM is permitted for measured CPU-bound bottlenecks such as compressing/processing large images or large in-memory search indexes. Evaluate bundle, startup, memory and crossing costs first. No Rust rewrite just for FPS: browser layout/GPU and scheduling govern rendering.
- Smoke tests pass at 1440x900 desktop and 390x844 mobile emulation; actual 120 Hz hardware smoothness and sustained frame rates not yet validated.
