CREATE TABLE IF NOT EXISTS user_ips (user_id INTEGER NOT NULL, ip TEXT NOT NULL, country TEXT, first INTEGER NOT NULL, last INTEGER NOT NULL, n INTEGER NOT NULL DEFAULT 1, PRIMARY KEY (user_id, ip));
CREATE INDEX IF NOT EXISTS idx_user_ips_ip ON user_ips(ip);
CREATE INDEX IF NOT EXISTS idx_user_ips_last ON user_ips(last);
