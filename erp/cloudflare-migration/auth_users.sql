-- Credentials store for the hand-rolled auth system that replaces Supabase
-- Auth. Not in database.types.ts because Supabase kept its users table in a
-- separate internal schema the generator never saw.
CREATE TABLE IF NOT EXISTS auth_users (
  id TEXT PRIMARY KEY NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  full_name TEXT,
  company_name TEXT,
  phone TEXT,
  terms_accepted_at TEXT,
  created_at TEXT NOT NULL
);
