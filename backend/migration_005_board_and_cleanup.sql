-- Remove test-only orders table and add storefront Update Board & Site Settings.
DROP TABLE IF EXISTS orders;

CREATE TABLE IF NOT EXISTS site_settings (
  id INTEGER PRIMARY KEY CHECK(id=1),
  hero_image_key TEXT NOT NULL DEFAULT '',
  hero_image_file_id TEXT NOT NULL DEFAULT '',
  hero_title_th TEXT NOT NULL DEFAULT 'MINI RC',
  hero_title_en TEXT NOT NULL DEFAULT 'MINI RC',
  hero_subtitle_th TEXT NOT NULL DEFAULT 'แคตตาล็อกอุปกรณ์ RC คุณภาพ พร้อมให้คำปรึกษาและสั่งซื้อผ่าน LINE',
  hero_subtitle_en TEXT NOT NULL DEFAULT 'RC Parts & Models Catalogue — Direct Inquiry via LINE',
  updated_at TEXT NOT NULL DEFAULT ''
);
INSERT OR IGNORE INTO site_settings(id) VALUES(1);

CREATE TABLE IF NOT EXISTS board_posts (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL DEFAULT 'announcement' CHECK(kind IN ('announcement','new_arrival','promo')),
  title_th TEXT NOT NULL,
  title_en TEXT NOT NULL DEFAULT '',
  body_th TEXT NOT NULL DEFAULT '',
  body_en TEXT NOT NULL DEFAULT '',
  image_key TEXT NOT NULL DEFAULT '',
  image_file_id TEXT NOT NULL DEFAULT '',
  link_sku TEXT NOT NULL DEFAULT '',
  pinned INTEGER NOT NULL DEFAULT 0 CHECK(pinned IN (0,1)),
  status TEXT NOT NULL DEFAULT 'published' CHECK(status IN ('draft','published')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_board_posts_pub ON board_posts(status,pinned DESC,updated_at DESC);
