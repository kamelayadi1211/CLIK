-- e-mail de récupération + codes de vérification
ALTER TABLE users ADD COLUMN email TEXT;
ALTER TABLE users ADD COLUMN email_ok INTEGER NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX idx_users_email ON users(email) WHERE email_ok = 1;
CREATE TABLE codes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  email TEXT NOT NULL,
  purpose TEXT NOT NULL,          -- 'verify' | 'reset'
  hash TEXT NOT NULL,
  expires INTEGER NOT NULL,
  tries INTEGER NOT NULL DEFAULT 0,
  created INTEGER NOT NULL
);
CREATE INDEX idx_codes_user ON codes(user_id, purpose);
