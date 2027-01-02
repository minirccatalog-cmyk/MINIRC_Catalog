-- Additional admin Gmail allowlist managed from the passcode-protected Admin panel.
-- Never exposed to public storefront endpoints.
CREATE TABLE IF NOT EXISTS admin_emails (
  email TEXT PRIMARY KEY,
  added_by TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);
