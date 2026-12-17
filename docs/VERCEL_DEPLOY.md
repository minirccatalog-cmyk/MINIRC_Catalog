# Deploy MINI RC on Vercel

Import this repository in the dedicated MINI RC Vercel account. Select Vite framework, repository root, build command npm run build, output directory dist. No secret environment variables are needed for the public catalog. The included vercel.json proxies only the public catalog API to Cloudflare Workers. Internal write endpoints are not proxied.

The /admin route redirects to the deployed Google Apps Script owner-only web app. Its source is in apps-script/. It must execute on Apps Script, not as a static Vercel HTML file; the Google account authentication and server-side script calls are required. Do not copy Admin.html into public/ or expose the Sync token.

Cloudflare D1 and ImageKit remain the existing backend. Google Sheets Sync requires the remaining Script Properties setup and trigger installation; it is not completed merely by deploying Vercel.

Production catalogue is empty until actual products are entered and synced. Vercel deployment is handled by the repository owner.

For Apps Script source updates on a new machine, copy docs/LocalConfig.gs.example to apps-script/LocalConfig.gs and fill the private bindings before clasp push. This file is Git-ignored. Existing deployed Apps Script is unchanged.
