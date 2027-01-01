# Vercel deployment: Catalog + Admin

One Vercel project, same repository:
- / — public React catalog
- /admin — standalone Admin frontend, rendered on Vercel (no Apps Script UI)
- /api/catalog — public read-only Cloudflare proxy
- /api/admin — server-side Google Identity Services login, signed session cookie and signed headless Apps Script RPC bridge

Vercel build: Vite, root ./, npm run build, dist. Google Cloud OAuth client: Web application, authorized JavaScript origin is the exact production origin (no path). Login uses Google ID token verified by google-auth-library on the Vercel server; no OAuth client secret or Sheets scope is needed for this sign-in. Set the authorized owner's verified email explicitly.

Required Vercel production environment variables:
- MINIRC_ADMIN_ORIGIN=https://minirc-catalog.com,https://www.minirc-catalog.com,https://minirc-catalog.vercel.app (comma-separated HTTPS origins)
- MINIRC_ADMIN_EMAIL: dedicated owner email(s), comma-separated for multiple admins (not committed)
- MINIRC_GOOGLE_CLIENT_ID: public OAuth web client ID
- MINIRC_GAS_URL: deployed headless Apps Script /exec URL, not the legacy Admin webapp
- MINIRC_SESSION_SECRET: 64-char random hex; separate from bridge token
- MINIRC_BRIDGE_TOKEN: 64-char random hex shared ONLY with Apps Script ADMIN_BRIDGE_TOKEN

In Apps Script Project Settings, retain API_BASE and SYNC_TOKEN, add ADMIN_BRIDGE_TOKEN with same value as MINIRC_BRIDGE_TOKEN. All secrets are server-side; never use a VITE_ prefix. Keep existing Auto Sync triggers. Headless bridge deployment runs as deployer and has anonymous network reachability solely to allow server-to-server requests; each request is HMAC authenticated, timestamp- and nonce-checked, and restricted to operation allowlist. Anonymous GET is informational, unsigned POST is rejected. No admin UI served from this deployment.

On the dedicated PC the two new secrets are stored Windows DPAPI-encrypted outside Git. Do not print them; use clipboard only while transferring to the relevant secret fields, then clear it. Existing owner-only @1 Admin deployment may be kept temporarily during migration and retired after deployed Vercel Google login and actual sync/image test.

Apps Script source changes on a new machine require creating apps-script/LocalConfig.gs from docs/LocalConfig.gs.example before clasp push. The local bindings are Git-ignored. No change to existing installed triggers required.

If Vercel settings are incomplete the Admin API returns 503 and no protected operations can run. Production authentication still needs a real OAuth client and a Vercel deploy with these variables.
