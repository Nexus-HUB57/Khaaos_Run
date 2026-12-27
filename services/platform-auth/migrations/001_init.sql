CREATE TABLE IF NOT EXISTS platform_users (
 id text PRIMARY KEY, email text NOT NULL UNIQUE, password_hash text,
 email_verified boolean NOT NULL DEFAULT false, terms_version text NOT NULL, privacy_version text NOT NULL,
 created_at bigint NOT NULL
);
CREATE TABLE IF NOT EXISTS platform_sessions (
 token_hash text PRIMARY KEY, user_id text NOT NULL REFERENCES platform_users(id) ON DELETE CASCADE,
 expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS platform_sessions_user_idx ON platform_sessions(user_id);
CREATE TABLE IF NOT EXISTS platform_tokens (
 token_hash text PRIMARY KEY, user_id text NOT NULL REFERENCES platform_users(id) ON DELETE CASCADE,
 type text NOT NULL CHECK(type IN ('verify','recovery')), expires_at timestamptz NOT NULL, used_at timestamptz
);
CREATE TABLE IF NOT EXISTS platform_oidc_states (
 state_hash text PRIMARY KEY, nonce_hash text NOT NULL, verifier text NOT NULL, age_confirmed boolean NOT NULL DEFAULT false, expires_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS platform_oidc_accounts (
 issuer text NOT NULL, subject text NOT NULL, user_id text NOT NULL REFERENCES platform_users(id) ON DELETE CASCADE,
 PRIMARY KEY(issuer,subject)
);
