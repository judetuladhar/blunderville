-- Milestone 3.4: Student homework completion tracking & optional per-assignment coach notes
ALTER TABLE homework_assignments ADD COLUMN completed_at TEXT;
ALTER TABLE homework_assignments ADD COLUMN notes TEXT NOT NULL DEFAULT '';
