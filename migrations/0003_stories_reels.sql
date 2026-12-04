-- Stories (24 h) et reels (vidéos courtes)
CREATE TABLE IF NOT EXISTS stories(
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL,
  media TEXT NOT NULL,
  kind TEXT NOT NULL,
  caption TEXT NOT NULL DEFAULT '',
  created INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_stories_user ON stories(user_id, created);
CREATE INDEX IF NOT EXISTS idx_stories_created ON stories(created);

CREATE TABLE IF NOT EXISTS reels(
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL,
  media TEXT NOT NULL,
  caption TEXT NOT NULL DEFAULT '',
  created INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_reels_user ON reels(user_id, id);

CREATE TABLE IF NOT EXISTS reel_likes(
  reel_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  PRIMARY KEY(reel_id, user_id)
);
