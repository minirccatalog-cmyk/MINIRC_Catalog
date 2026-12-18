PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS catalog_versions (
 version TEXT PRIMARY KEY, created_at TEXT NOT NULL, state TEXT NOT NULL CHECK(state IN ('staged','published','retired'))
);
CREATE TABLE IF NOT EXISTS catalog_state (
 id INTEGER PRIMARY KEY CHECK(id=1), active_version TEXT REFERENCES catalog_versions(version), revision INTEGER NOT NULL DEFAULT 0
);
INSERT OR IGNORE INTO catalog_state(id) VALUES(1);
CREATE TABLE IF NOT EXISTS categories (
 version TEXT NOT NULL REFERENCES catalog_versions(version), id TEXT NOT NULL, parent_id TEXT,
 name_th TEXT NOT NULL, name_en TEXT NOT NULL, sort_order INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL,
 PRIMARY KEY(version,id)
);
CREATE TABLE IF NOT EXISTS brands (
 version TEXT NOT NULL REFERENCES catalog_versions(version), id TEXT NOT NULL, name TEXT NOT NULL, status TEXT NOT NULL,
 PRIMARY KEY(version,id)
);
CREATE TABLE IF NOT EXISTS products (
 version TEXT NOT NULL REFERENCES catalog_versions(version), id TEXT NOT NULL, sku TEXT NOT NULL,
 name_th TEXT NOT NULL, name_en TEXT NOT NULL, description_th TEXT, description_en TEXT,
 category_id TEXT NOT NULL, brand_id TEXT, price_minor INTEGER CHECK(price_minor IS NULL OR price_minor>=0),
 currency TEXT NOT NULL DEFAULT 'THB', availability TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('draft','published','hidden')), updated_at TEXT NOT NULL,
 content_hash TEXT NOT NULL, PRIMARY KEY(version,id), UNIQUE(version,sku),
 FOREIGN KEY(version,category_id) REFERENCES categories(version,id),
 FOREIGN KEY(version,brand_id) REFERENCES brands(version,id)
);
CREATE TABLE IF NOT EXISTS specifications (
 version TEXT NOT NULL, product_id TEXT NOT NULL, attribute_id TEXT NOT NULL, label_th TEXT NOT NULL,
 label_en TEXT NOT NULL, value_th TEXT, value_en TEXT, numeric_value REAL, unit TEXT, sort_order INTEGER DEFAULT 0,
 PRIMARY KEY(version,product_id,attribute_id), FOREIGN KEY(version,product_id) REFERENCES products(version,id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS product_images (
 version TEXT NOT NULL, id TEXT NOT NULL, product_id TEXT NOT NULL, object_key TEXT NOT NULL, thumbnail_key TEXT,
 alt_th TEXT, alt_en TEXT, sort_order INTEGER DEFAULT 0, is_cover INTEGER NOT NULL DEFAULT 0 CHECK(is_cover IN(0,1)),
 storage_provider TEXT NOT NULL DEFAULT 'imagekit', provider_file_id TEXT,
 PRIMARY KEY(version,id), FOREIGN KEY(version,product_id) REFERENCES products(version,id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_products_browse ON products(version,status,category_id,brand_id);
CREATE INDEX IF NOT EXISTS idx_products_price ON products(version,status,price_minor);
CREATE INDEX IF NOT EXISTS idx_images_product ON product_images(version,product_id,sort_order);
CREATE INDEX IF NOT EXISTS idx_spec_filter ON specifications(version,attribute_id,numeric_value);
CREATE UNIQUE INDEX IF NOT EXISTS idx_one_cover ON product_images(version,product_id) WHERE is_cover=1;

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
