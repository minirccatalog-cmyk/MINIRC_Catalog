-- For existing database created with pre-ImageKit schema only.
ALTER TABLE product_images ADD COLUMN storage_provider TEXT NOT NULL DEFAULT 'imagekit';
ALTER TABLE product_images ADD COLUMN provider_file_id TEXT;
