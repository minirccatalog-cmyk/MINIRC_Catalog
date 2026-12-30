-- Verified legacy-page video links. Only fill empty URLs on the exact catalog products.
-- Source: https://www.minircflying.com/index.php?Id=<page>&ac=article&lay=show
WITH links(id,sku,video_url) AS (VALUES
 ('mrc-03fec7068de8b71d','MRC-ACC-03FEC7','https://www.youtube.com/watch?v=MuczkfeLz4Y') , -- 540025734
 ('mrc-d2fe3287d9898ece','MRC-ACC-D2FE32','https://www.youtube.com/watch?v=MuczkfeLz4Y') , -- 540025734
 ('mrc-ee905d86ce3b8536','MRC-ACC-EE905D','https://www.youtube.com/watch?v=_D3XUjZZ2Js') , -- 2147550117
 ('mrc-74d12771dae640ef','MRC-ACC-74D127','https://www.youtube.com/watch?v=_D3XUjZZ2Js') , -- 2147550117
 ('mrc-0b32d8cc2c934099','MRC-ENG-0B32D8','https://www.youtube.com/watch?v=DJGoZAtxnAc') , -- 2147554342
 ('mrc-61f25e6623cbcf57','MRC-ACC-61F25E','https://www.youtube.com/watch?v=DJGoZAtxnAc') , -- 2147554342
 ('shp-18349588358','SHP-18349588358','https://www.youtube.com/watch?v=DJGoZAtxnAc') , -- 2147554342
 ('mrc-1bc5ccd2aa6abea8','MRC-ENG-1BC5CC','https://www.youtube.com/watch?v=h6XiRlL7ppY') , -- 2147554342
 ('shp-25814516980','SHP-25814516980','https://www.youtube.com/watch?v=h6XiRlL7ppY') , -- 2147554342
 ('mrc-9ae7c51e3c3a17ca','MRC-ENG-9AE7C5','https://www.youtube.com/watch?v=cUXj9e8Jlfg') , -- 2147554342
 ('shp-26333675024','SHP-26333675024','https://www.youtube.com/watch?v=y2t5uzSOHKg') , -- 540006049
 ('shp-23380931999','SHP-23380931999','https://www.youtube.com/watch?v=C4ggfeqbDEw') , -- 2147551351
 ('shp-9493809770','SHP-9493809770','https://www.youtube.com/watch?v=dJGDUSedmJc') -- 2147554342
)
UPDATE products SET video_url=(SELECT video_url FROM links WHERE links.id=products.id AND links.sku=products.sku), updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),content_hash=content_hash||':legacy-video'
WHERE version=(SELECT active_version FROM catalog_state WHERE id=1) AND TRIM(COALESCE(video_url,''))='' AND EXISTS(SELECT 1 FROM links WHERE links.id=products.id AND links.sku=products.sku);
UPDATE catalog_state SET revision=revision+1 WHERE id=1 AND changes()>0;
