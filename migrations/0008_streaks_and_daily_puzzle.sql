CREATE TABLE user_streaks (
	user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
	current_streak INTEGER NOT NULL DEFAULT 0,
	longest_streak INTEGER NOT NULL DEFAULT 0,
	last_active_date TEXT,
	streak_freezes INTEGER NOT NULL DEFAULT 1,
	puzzle_streak INTEGER NOT NULL DEFAULT 0,
	longest_puzzle_streak INTEGER NOT NULL DEFAULT 0,
	last_puzzle_solved_date TEXT,
	updated_at TEXT NOT NULL
);

CREATE TABLE daily_puzzle_solves (
	user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
	puzzle_date TEXT NOT NULL,
	puzzle_id TEXT NOT NULL,
	solved_at TEXT NOT NULL,
	PRIMARY KEY (user_id, puzzle_date)
);

CREATE TABLE daily_puzzle_cache (
	puzzle_date TEXT PRIMARY KEY,
	puzzle_id TEXT NOT NULL,
	payload_json TEXT NOT NULL,
	fetched_at TEXT NOT NULL
);
