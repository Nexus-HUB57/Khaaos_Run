ALTER TABLE platform_users ADD COLUMN IF NOT EXISTS name text;
ALTER TABLE platform_users ADD COLUMN IF NOT EXISTS age_confirmed_at timestamptz;
ALTER TABLE platform_users ADD COLUMN IF NOT EXISTS terms_accepted_at timestamptz;
ALTER TABLE platform_users ADD COLUMN IF NOT EXISTS privacy_accepted_at timestamptz;
