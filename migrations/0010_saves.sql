CREATE TABLE IF NOT EXISTS saves (user_id INTEGER NOT NULL, post_id INTEGER NOT NULL, created INTEGER NOT NULL, PRIMARY KEY (user_id, post_id));
CREATE INDEX IF NOT EXISTS idx_saves_user ON saves(user_id, created);
