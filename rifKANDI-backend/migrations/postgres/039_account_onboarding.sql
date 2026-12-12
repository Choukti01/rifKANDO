-- NULL deliberately keeps existing accounts opted out until they open Help.
ALTER TABLE users ADD COLUMN IF NOT EXISTS onboarding_progress TEXT;
