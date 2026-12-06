CREATE TABLE post_likes (post_id INTEGER NOT NULL, user_id INTEGER NOT NULL, PRIMARY KEY (post_id, user_id));
CREATE TABLE story_views (story_id INTEGER NOT NULL, user_id INTEGER NOT NULL, created INTEGER NOT NULL, PRIMARY KEY (story_id, user_id));
CREATE TABLE activity (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, kind TEXT NOT NULL, from_id INTEGER NOT NULL, target INTEGER, text TEXT, created INTEGER NOT NULL);
CREATE INDEX idx_activity_user ON activity(user_id, id);
ALTER TABLE users ADD COLUMN activity_seen INTEGER NOT NULL DEFAULT 0;
