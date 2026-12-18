-- Blunderville v2 Initial D1 Schema (SQLite)

CREATE TABLE users (
	id TEXT PRIMARY KEY,
	username TEXT NOT NULL UNIQUE COLLATE NOCASE,
	display_name TEXT NOT NULL,
	password_hash TEXT NOT NULL,
	is_admin INTEGER NOT NULL DEFAULT 0 CHECK (is_admin IN (0, 1)),
	is_coach INTEGER NOT NULL DEFAULT 0 CHECK (is_coach IN (0, 1)),
	is_student INTEGER NOT NULL DEFAULT 1 CHECK (is_student IN (0, 1)),
	parent_email TEXT,
	chesscom_username TEXT,
	lichess_username TEXT,
	bio TEXT,
	theme_prefs_json TEXT NOT NULL DEFAULT '{}',
	created_by_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
	last_seen_at TEXT,
	created_at TEXT NOT NULL,
	updated_at TEXT NOT NULL
);

CREATE INDEX idx_users_created_by ON users(created_by_user_id);

CREATE TABLE sessions (
	id TEXT PRIMARY KEY,
	user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	expires_at INTEGER NOT NULL,
	created_at TEXT NOT NULL
);

CREATE INDEX idx_sessions_user ON sessions(user_id);
CREATE INDEX idx_sessions_expires ON sessions(expires_at);

CREATE TABLE coach_students (
	coach_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	coach_note TEXT,
	created_at TEXT NOT NULL,
	PRIMARY KEY (coach_id, student_id),
	CHECK (coach_id <> student_id)
);

CREATE INDEX idx_coach_students_student ON coach_students(student_id);

CREATE TABLE friendships (
	id TEXT PRIMARY KEY,
	requester_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	addressee_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted')),
	created_at TEXT NOT NULL,
	updated_at TEXT NOT NULL,
	CHECK (requester_id <> addressee_id)
);

CREATE UNIQUE INDEX idx_friendships_pair
	ON friendships (MIN(requester_id, addressee_id), MAX(requester_id, addressee_id));
CREATE INDEX idx_friendships_addressee ON friendships(addressee_id, status);

CREATE TABLE external_ratings_cache (
	user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	platform TEXT NOT NULL CHECK (platform IN ('chesscom', 'lichess')),
	handle TEXT NOT NULL,
	current_ratings_json TEXT NOT NULL DEFAULT '{}',
	history_json TEXT NOT NULL DEFAULT '[]',
	fetched_at TEXT NOT NULL,
	PRIMARY KEY (user_id, platform)
);

CREATE TABLE classrooms (
	id TEXT PRIMARY KEY,
	coach_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	title TEXT NOT NULL,
	description TEXT NOT NULL DEFAULT '',
	join_code TEXT UNIQUE COLLATE NOCASE,
	visibility TEXT NOT NULL DEFAULT 'invite_only' CHECK (visibility IN ('invite_only', 'public')),
	status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'live', 'ended')),
	active_chapter_id TEXT,
	settings_json TEXT NOT NULL DEFAULT '{}',
	last_hosted_at TEXT,
	created_at TEXT NOT NULL,
	updated_at TEXT NOT NULL
);

CREATE INDEX idx_classrooms_coach_status ON classrooms(coach_id, status);

CREATE TABLE classroom_chapters (
	id TEXT PRIMARY KEY,
	classroom_id TEXT NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
	sort_order INTEGER NOT NULL DEFAULT 0,
	title TEXT NOT NULL,
	starting_fen TEXT NOT NULL DEFAULT 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
	move_tree_json TEXT NOT NULL DEFAULT '{}',
	active_node_id TEXT,
	annotations_json TEXT NOT NULL DEFAULT '{}',
	coach_notes TEXT NOT NULL DEFAULT '',
	created_at TEXT NOT NULL,
	updated_at TEXT NOT NULL
);

CREATE INDEX idx_chapters_classroom_order ON classroom_chapters(classroom_id, sort_order);

CREATE TABLE classroom_invites (
	classroom_id TEXT NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
	student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	invited_by_coach_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'dismissed')),
	created_at TEXT NOT NULL,
	PRIMARY KEY (classroom_id, student_id)
);

CREATE INDEX idx_invites_student_status ON classroom_invites(student_id, status);

CREATE TABLE classroom_participants_history (
	classroom_id TEXT NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
	user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	role_in_room TEXT NOT NULL CHECK (role_in_room IN ('coach', 'student')),
	first_joined_at TEXT NOT NULL,
	last_joined_at TEXT NOT NULL,
	PRIMARY KEY (classroom_id, user_id)
);

CREATE INDEX idx_history_user_last_joined ON classroom_participants_history(user_id, last_joined_at DESC);

CREATE TABLE homework_assignments (
	id TEXT PRIMARY KEY,
	coach_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	slot_order INTEGER NOT NULL DEFAULT 0,
	title TEXT NOT NULL,
	source_type TEXT NOT NULL CHECK (source_type IN ('youtube', 'lichess_study', 'google_doc', 'blunderville_game', 'external')),
	url TEXT NOT NULL,
	assigned_at TEXT NOT NULL
);

CREATE INDEX idx_homework_student_slot ON homework_assignments(student_id, slot_order);

CREATE TABLE lesson_notes (
	classroom_id TEXT NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
	user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	content_md TEXT NOT NULL DEFAULT '',
	updated_at TEXT NOT NULL,
	PRIMARY KEY (classroom_id, user_id)
);

CREATE TABLE favorited_games (
	id TEXT PRIMARY KEY,
	user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	title TEXT NOT NULL,
	pgn_or_fen TEXT NOT NULL,
	source_url TEXT,
	created_at TEXT NOT NULL
);

CREATE INDEX idx_favorited_games_user ON favorited_games(user_id, created_at DESC);
