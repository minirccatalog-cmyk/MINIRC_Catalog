-- Add optional embeddable video/post URL (YouTube, Facebook, TikTok, etc.) to board_posts.
ALTER TABLE board_posts ADD COLUMN media_url TEXT NOT NULL DEFAULT '';
