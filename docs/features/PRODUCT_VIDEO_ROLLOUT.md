# Product video and board media

Current code: `src/Gallery.svelte`, `src/MediaEmbed.svelte`, `src/mediaEmbed.ts`, `src/ProductVideoBadge.svelte`, `src/Board.svelte`, `src/admin/ProductsView.svelte`, `src/admin/BoardView.svelte`.

- Product video URL is `Video_URL` in Sheets, `video_url` in D1, and `videoUrl` in storefront types/snapshot. Existing migration files 008–011 cover addition, mirroring and legacy imports. They are historical changes; do not reapply them just to add a video.
- Product cards display a video badge for supported video links. The detail gallery puts the video first, followed by photos; playback is user initiated. Filtering by video availability works with catalog/snapshot data.
- Board media links have independent `Media_URL`; post kinds include video, tutorial and technical; related product uses SKU and displays product information. Board posts can be pinned or have expiry.
- MediaEmbed supports provider-specific presentation and fallback links; source URL eligibility and third-party playback availability may vary. Short social links may be normalized by existing Worker functionality.
- Tests: catalog-video-browser, legacy-video-import, sheet-video, catalog-gallery, board-related-product. Local fixture tests cannot guarantee every external video's availability.

See [schema](../data/SHEET_SCHEMA.md), [testing](../quality/TESTING.md).
