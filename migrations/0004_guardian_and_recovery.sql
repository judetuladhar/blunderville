-- Milestone 3.2.2: Self-service Recovery Key and Kid / Guardian Safety Mode

ALTER TABLE users ADD COLUMN recovery_key_hash TEXT;
ALTER TABLE users ADD COLUMN kid_mode_enabled INTEGER NOT NULL DEFAULT 0 CHECK (kid_mode_enabled IN (0, 1));
ALTER TABLE users ADD COLUMN guardian_pin_hash TEXT;
