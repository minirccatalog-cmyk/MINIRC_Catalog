-- Store editable shop information (contact, hours, location, downloads, combos) in site_settings
ALTER TABLE site_settings ADD COLUMN info_json TEXT NOT NULL DEFAULT '';
