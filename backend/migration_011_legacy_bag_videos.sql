-- Verified bag-product video links from https://www.minircflying.com/index.php?lay=show&ac=article&Id=540018620
WITH links(id,sku,video_url) AS (VALUES
 ('mrc-01236a2c3b89258c','MRC-RAD-01236A','https://www.youtube.com/watch?v=D6y3Ue3miiw'),
 ('mrc-297f78cea14e3e78','MRC-RAD-297F78','https://www.youtube.com/watch?v=ZMFNTLPtDcY'),
 ('mrc-7440b01768b762fc','MRC-RAD-7440B0','https://www.youtube.com/watch?v=zArWFjfXMz0&t=10s'),
 ('mrc-d19d687390df02c8','MRC-RAD-D19D68','https://www.youtube.com/watch?v=9kAyLz1Sk_A'),
 ('mrc-d481736bb3b895f8','MRC-RAD-D48173','https://www.youtube.com/watch?v=jh0QL7PN41k'),
 ('mrc-f6b357b390d20e14','MRC-RAD-F6B357','https://www.youtube.com/watch?v=pCaGAfFxIC4')
)
UPDATE products SET video_url=(SELECT video_url FROM links WHERE links.id=products.id AND links.sku=products.sku), updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),content_hash=content_hash||':legacy-video'
WHERE version=(SELECT active_version FROM catalog_state WHERE id=1) AND TRIM(COALESCE(video_url,''))='' AND EXISTS(SELECT 1 FROM links WHERE links.id=products.id AND links.sku=products.sku);
UPDATE catalog_state SET revision=revision+1 WHERE id=1 AND changes()>0;
