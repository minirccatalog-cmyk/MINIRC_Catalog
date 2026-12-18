CREATE TABLE IF NOT EXISTS orders (
 id TEXT PRIMARY KEY,
 access_hash TEXT NOT NULL,
 recovery_hash TEXT,
 status TEXT NOT NULL DEFAULT 'preparing' CHECK(status IN ('preparing','packed','shipped','cancelled')),
 paid INTEGER NOT NULL DEFAULT 0 CHECK(paid IN (0,1)),
 items_json TEXT NOT NULL CHECK(json_valid(items_json)),
 charges_json TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(charges_json)),
 tracking TEXT,
 created_at INTEGER NOT NULL,
 updated_at INTEGER NOT NULL,
 shipped_at INTEGER,
 version INTEGER NOT NULL DEFAULT 1,
 archived_version INTEGER
);
CREATE INDEX IF NOT EXISTS orders_updated ON orders(updated_at DESC);
CREATE INDEX IF NOT EXISTS orders_archive ON orders(shipped_at,archived_version);
