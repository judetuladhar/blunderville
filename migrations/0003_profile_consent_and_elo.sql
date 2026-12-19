-- Blunderville v2: Coach Password-Reset Consent & Cached/Self-Reported Elo

ALTER TABLE coach_students ADD COLUMN allow_password_reset INTEGER NOT NULL DEFAULT 0 CHECK (allow_password_reset IN (0, 1));

UPDATE coach_students
SET allow_password_reset = 1
WHERE EXISTS (
	SELECT 1 FROM users u
	WHERE u.id = coach_students.student_id
	  AND u.created_by_user_id = coach_students.coach_id
);

ALTER TABLE users ADD COLUMN self_reported_elo INTEGER;
ALTER TABLE users ADD COLUMN cached_elo INTEGER;
