-- Preserve existing board posts while extending supported content types.
CREATE TABLE board_posts_next (
 id TEXT PRIMARY KEY,
 kind TEXT NOT NULL DEFAULT 'announcement' CHECK(kind IN ('announcement','new_arrival','promo','video','tutorial','technical')),
 title_th TEXT NOT NULL,
 title_en TEXT NOT NULL DEFAULT '',
 body_th TEXT NOT NULL DEFAULT '',
 body_en TEXT NOT NULL DEFAULT '',
 image_key TEXT NOT NULL DEFAULT '',
 image_file_id TEXT NOT NULL DEFAULT '',
 media_url TEXT NOT NULL DEFAULT '',
 link_sku TEXT NOT NULL DEFAULT '',
 expires_at TEXT NOT NULL DEFAULT '',
 pinned INTEGER NOT NULL DEFAULT 0 CHECK(pinned IN (0,1)),
 status TEXT NOT NULL DEFAULT 'published' CHECK(status IN ('draft','published')),
 created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL
);
INSERT INTO board_posts_next (id,kind,title_th,title_en,body_th,body_en,image_key,image_file_id,media_url,link_sku,expires_at,pinned,status,created_at,updated_at) SELECT id,kind,title_th,title_en,body_th,body_en,image_key,image_file_id,media_url,link_sku,expires_at,pinned,status,created_at,updated_at FROM board_posts;
DROP TABLE board_posts;
ALTER TABLE board_posts_next RENAME TO board_posts;
CREATE INDEX idx_board_posts_pub ON board_posts(status,pinned DESC,updated_at DESC);
