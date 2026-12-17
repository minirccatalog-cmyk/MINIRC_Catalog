# MINI RC: Sync & Admin setup

Current implementation: Google Sheets is authoritative. D1 serves published catalog data; ImageKit stores compressed images. The owner-only Apps Script web app administers the sheet. Direct sheet edits are queued for 15-minute sync; Admin edits provide immediate sync. Product deletion does not delete original ImageKit media automatically.

## Deployment checklist
1. Sign in as the dedicated MINI RC user and enable Apps Script API at https://script.google.com/home/usersettings.
2. Use the named clasp profile minirc-catalog to create a spreadsheet-bound project and push apps-script/. The manifest limits webapp access to the deploying user.
3. Confirm Cloudflare workers.dev subdomain under the dedicated account. Enable workers_dev in wrangler.jsonc only when the endpoint is ready.
4. Generate a unique high-entropy SYNC_TOKEN, set it as a Worker secret and as an Apps Script property. Keep it out of Git, logs, and frontend. IMAGEKIT_PRIVATE_KEY is already a Worker secret.
5. Set API_BASE in Apps Script properties to the actual deployed minirc-api workers.dev base URL.
6. Deploy Worker and verify public catalog endpoint and rejection of unauthenticated internal requests. Install triggers by running installMiniRcTriggers as the owner and approving Google permissions.
7. Deploy Apps Script web app as owner-only, verify deploy URL and run an initial Sync. Verify category rows and revision. Test actual image upload with a dedicated test product, then remove test data and verify cleanup.
8. Keep the repository isolated. Do not publish local secret files.

## Image profiles
Economy: 1024px, target 80KB; Balanced: 1600px, target 150KB; High: 2048px, target 300KB. WebP, adaptive compression, 400KB hard cap. Actual size depends on content.

## Current limitations
350 changed rows per atomic sync; larger bulk changes require staged import implementation. Entirely empty or unusually large deletions require explicit confirmation. Real remote sync and actual ImageKit upload have not yet been verified. 120fps remains a target, dependent on device/browser.

## Actual deployment
Worker: https://minirc-api.minirc-catalog.workers.dev
Admin: https://script.google.com/macros/s/AKfycbzIaj_mUWyoBcgDOfhciXfDckLVxeHfF5xR-Mf0PcKEa7MUsNZQsOWSyeV1a3ImE7fzGg/exec
The locally generated sync token is Windows DPAPI-encrypted outside the repo and set as Worker secret. Transfer to Script Properties manually without logging it.
