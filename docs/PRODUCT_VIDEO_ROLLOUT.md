# Product videos: rollout notes

The catalog's existing video player is reused. D1 and the sheet public catalog accept `video=1`, combined with other search and filter parameters. The seed migration is based on links embedded in the legacy site; it is not an exhaustive inventory, and each URL should be checked for playback.

Before deploying:
1. Confirm the Products header has the original 13 columns in their expected order. Add Video_URL as column 14, using the non-destructive initializer (or identical manual header edit). Do not clear any rows. Preserve existing D1 video URLs by copying them into the matching sheet Product_ID/SKU rows before any Sheet-to-D1 full snapshot runs. Do not assume blank cells mean existing D1 links should be deleted.
2. Confirm there are no outstanding Sheet-only edits, and coordinate the scheduled sync during the schema rollout.
3. Apply migration 009 (mirror triggers) after migration 008 is verified present. Deploy the Worker and Apps Script together, using the project's existing deployments.
4. Verify both catalog backends return the same Video_URL data, then apply migration 010 (exact ID + SKU, only empty URLs).
5. Export the D1 changes through the normal mirror workflow; verify that the Sheet contains the video URLs and that its fallback lists the same products. Review differing or already-filled links instead of overwriting.
6. Push frontend to main only after the backend is ready; verify on desktop and mobile.
7. Check whether the legacy videos are still playable and eligible for embedding on the live site.

Isolated tests: catalog-api, sync-api, d1-integration, legacy-video-import, sheet-video, catalog-video-browser and catalog-history. The browser tests use local mocked responses.
