CREATE TABLE IF NOT EXISTS story_votes (
  story_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL,
  opt INTEGER NOT NULL,
  PRIMARY KEY (story_id, user_id)
);
