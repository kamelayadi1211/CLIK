CREATE TABLE IF NOT EXISTS instants (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  media TEXT NOT NULL,
  caption TEXT NOT NULL DEFAULT '',
  audience TEXT NOT NULL DEFAULT 'mutuals',
  created INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_instants_created ON instants(created);
CREATE TABLE IF NOT EXISTS instant_views (
  instant_id INTEGER NOT NULL,
  viewer INTEGER NOT NULL,
  viewed_at INTEGER NOT NULL,
  PRIMARY KEY (instant_id, viewer)
);
