CREATE TABLE comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL,            -- 'reel' | 'post'
  target INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  body TEXT NOT NULL,
  created INTEGER NOT NULL
);
CREATE INDEX idx_comments_target ON comments(kind, target, id);
CREATE TABLE story_likes (
  story_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  PRIMARY KEY (story_id, user_id)
);
