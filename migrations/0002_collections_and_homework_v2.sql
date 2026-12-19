-- Blunderville v2 Schema Expansion: Connect Codes, Connection Requests, Study Collections & Multi-Coach Homework

ALTER TABLE users ADD COLUMN connect_code TEXT;

CREATE UNIQUE INDEX idx_users_connect_code
	ON users(connect_code COLLATE NOCASE)
	WHERE connect_code IS NOT NULL;

CREATE TABLE connection_requests (
	id TEXT PRIMARY KEY,
	requester_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	target_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	kind TEXT NOT NULL CHECK (kind IN ('friend', 'coach_student')),
	status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined')),
	created_at TEXT NOT NULL,
	updated_at TEXT NOT NULL,
	CHECK (requester_id <> target_id)
);

CREATE INDEX idx_conn_req_target_status ON connection_requests(target_id, status);

CREATE TABLE study_folders (
	id TEXT PRIMARY KEY,
	user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	name TEXT NOT NULL,
	parent_folder_id TEXT REFERENCES study_folders(id) ON DELETE SET NULL,
	sort_order INTEGER NOT NULL DEFAULT 0,
	created_at TEXT NOT NULL,
	updated_at TEXT NOT NULL
);

CREATE INDEX idx_study_folders_user ON study_folders(user_id, sort_order);

CREATE TABLE saved_studies (
	id TEXT PRIMARY KEY,
	user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	folder_id TEXT REFERENCES study_folders(id) ON DELETE SET NULL,
	source_classroom_id TEXT REFERENCES classrooms(id) ON DELETE SET NULL,
	title TEXT NOT NULL,
	description TEXT NOT NULL DEFAULT '',
	chapters_json TEXT NOT NULL DEFAULT '[]',
	created_at TEXT NOT NULL,
	updated_at TEXT NOT NULL
);

CREATE INDEX idx_saved_studies_user_folder ON saved_studies(user_id, folder_id, updated_at DESC);

CREATE TABLE coach_homework_library (
	id TEXT PRIMARY KEY,
	coach_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	student_id TEXT REFERENCES users(id) ON DELETE CASCADE,
	title TEXT NOT NULL,
	source_type TEXT NOT NULL CHECK (source_type IN ('youtube', 'lichess_study', 'google_doc', 'blunderville_game', 'external')),
	url TEXT NOT NULL,
	notes TEXT NOT NULL DEFAULT '',
	created_at TEXT NOT NULL
);

CREATE INDEX idx_hw_library_coach_student ON coach_homework_library(coach_id, student_id);

ALTER TABLE homework_assignments ADD COLUMN is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1));
ALTER TABLE homework_assignments ADD COLUMN library_item_id TEXT REFERENCES coach_homework_library(id) ON DELETE SET NULL;

CREATE INDEX idx_homework_coach_student_active ON homework_assignments(coach_id, student_id, is_active);
