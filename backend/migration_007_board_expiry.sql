-- Add optional expiration date/timestamp for update board posts.
-- Empty string ('') means the post stays visible until an admin hides or deletes it.
ALTER TABLE board_posts ADD COLUMN expires_at TEXT NOT NULL DEFAULT '';
