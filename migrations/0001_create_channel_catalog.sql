CREATE TABLE IF NOT EXISTS catalog_metadata (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS channels (
  catalog_id TEXT NOT NULL,
  id TEXT NOT NULL,
  category_id TEXT NOT NULL,
  category_name TEXT NOT NULL,
  name TEXT NOT NULL,
  stream_url TEXT NOT NULL,
  logo_color TEXT NOT NULL,
  description TEXT NOT NULL,
  is_live INTEGER NOT NULL CHECK (is_live IN (0, 1)),
  number INTEGER NOT NULL,
  source_id TEXT,
  logo_url TEXT,
  PRIMARY KEY (catalog_id, id)
);

CREATE INDEX IF NOT EXISTS channels_by_catalog_number
  ON channels (catalog_id, number);

CREATE INDEX IF NOT EXISTS channels_by_catalog_category
  ON channels (catalog_id, category_id, number);
