-- Add optional product video URL (YouTube, Facebook, TikTok, or external link)
ALTER TABLE products ADD COLUMN video_url TEXT NOT NULL DEFAULT '';
