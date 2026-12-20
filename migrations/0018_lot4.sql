CREATE TABLE IF NOT EXISTS scheduled (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sender INTEGER NOT NULL,
  recipient INTEGER NOT NULL,
  body TEXT NOT NULL,
  send_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sched ON scheduled(send_at);
ALTER TABLE group_messages ADD COLUMN react TEXT;
ALTER TABLE group_messages ADD COLUMN ref TEXT;
ALTER TABLE group_messages ADD COLUMN votes TEXT;
