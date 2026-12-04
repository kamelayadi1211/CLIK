-- Profils, abonnements, blocages, publications, réactions
ALTER TABLE users ADD COLUMN bio TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN avatar TEXT;
ALTER TABLE messages ADD COLUMN react TEXT;
ALTER TABLE messages ADD COLUMN deleted INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS follows(
  follower INTEGER NOT NULL,
  followee INTEGER NOT NULL,
  created INTEGER NOT NULL,
  PRIMARY KEY(follower, followee)
);
CREATE INDEX IF NOT EXISTS idx_follows_followee ON follows(followee);

CREATE TABLE IF NOT EXISTS blocks(
  blocker INTEGER NOT NULL,
  blocked INTEGER NOT NULL,
  created INTEGER NOT NULL,
  PRIMARY KEY(blocker, blocked)
);
CREATE INDEX IF NOT EXISTS idx_blocks_blocked ON blocks(blocked);

CREATE TABLE IF NOT EXISTS posts(
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL,
  media TEXT NOT NULL,
  caption TEXT NOT NULL DEFAULT '',
  created INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_posts_user ON posts(user_id, id);
