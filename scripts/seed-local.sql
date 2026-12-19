-- Idempotent local development seed for Blunderville v2.
-- Dev password for all seeded accounts: blunderville-dev-123
-- Hash format: pbkdf2_sha256$100000$<salt_base64url>$<derived_key_base64url>

INSERT INTO users (
	id, username, display_name, password_hash, connect_code,
	is_admin, is_coach, is_student,
	parent_email, chesscom_username, lichess_username, bio,
	theme_prefs_json, created_by_user_id, last_seen_at, created_at, updated_at
) VALUES
(
	'user_admin_jude',
	'admin_jude',
	'Jude (Admin)',
	'pbkdf2_sha256$100000$YnYtZGV2LXNhbHQtYWRtMQ$HyvFRWzk80N1fZj4DeJN2Q-WMvYmrSOVCxYt_dUR1h4',
	'BVADM234',
	1, 1, 0,
	NULL, NULL, NULL, 'Platform administrator and head coach.',
	'{"mode":"light"}', NULL, '2026-12-18T00:00:00.000Z', '2026-12-18T00:00:00.000Z', '2026-12-18T00:00:00.000Z'
),
(
	'user_coach_jude',
	'coach_jude',
	'Coach Jude',
	'pbkdf2_sha256$100000$YnYtZGV2LXNhbHQtY2NoMQ$6l5RLAMHouFpvmzvOOw11UE_iT_2w61G_0upzq793lI',
	'BVCCH567',
	0, 1, 1,
	NULL, 'coach_jude_dev', 'coach_jude_dev', 'Tactics, endgames, and Sicilian structures.',
	'{"mode":"light"}', 'user_admin_jude', '2026-12-18T00:00:00.000Z', '2026-12-18T00:00:00.000Z', '2026-12-18T00:00:00.000Z'
),
(
	'user_student_alex',
	'student_alex',
	'Alex Rivera',
	'pbkdf2_sha256$100000$YnYtZGV2LXNhbHQtc3RkMQ$PlhxIEE_UHRf9c7c6nFicHFyaewcbxUabVOLuhAZa04',
	'BVSTD892',
	0, 0, 1,
	'alex.parent@example.com', 'alex_chess_dev', 'alex_lichess_dev', 'Working toward 1600 rapid.',
	'{"mode":"light"}', 'user_coach_jude', '2026-12-18T00:00:00.000Z', '2026-12-18T00:00:00.000Z', '2026-12-18T00:00:00.000Z'
)
ON CONFLICT(id) DO UPDATE SET
	connect_code = COALESCE(users.connect_code, excluded.connect_code);

INSERT INTO coach_students (coach_id, student_id, coach_note, allow_password_reset, created_at)
VALUES (
	'user_coach_jude',
	'user_student_alex',
	'Focus on Najdorf e5 pawn breaks and rook endgames.',
	1,
	'2026-12-18T00:00:00.000Z'
)
ON CONFLICT(coach_id, student_id) DO UPDATE SET
	allow_password_reset = 1;

INSERT INTO classrooms (
	id, coach_id, title, description, join_code, visibility, status,
	active_chapter_id, settings_json, last_hosted_at, created_at, updated_at
) VALUES (
	'cls_sicilian_basics',
	'user_coach_jude',
	'Sicilian Najdorf Fundamentals',
	'Key pawn breaks, piece placement, and tactical motifs on the queenside.',
	'CASTLE',
	'public',
	'draft',
	'chap_najdorf_1',
	'{"followCoachDefault":true,"allowNameEdit":true,"allowStudentMoves":true,"allowStudentNotations":true,"allowEngineEval":false,"allowOpeningsDb":true}',
	NULL,
	'2026-12-18T00:00:00.000Z',
	'2026-12-18T00:00:00.000Z'
)
ON CONFLICT(id) DO UPDATE SET
	join_code = excluded.join_code,
	visibility = excluded.visibility,
	updated_at = excluded.updated_at;

INSERT OR IGNORE INTO classroom_chapters (
	id, classroom_id, sort_order, title, starting_fen,
	move_tree_json, active_node_id, annotations_json, coach_notes, created_at, updated_at
) VALUES
(
	'chap_najdorf_1',
	'cls_sicilian_basics',
	0,
	'Chapter 1: 6.Bg5 e6 Structure',
	'rnbqkb1r/1p2pppp/p2p1n2/6B1/3NP3/2N5/PPP2PPP/R2QKB1R b KQkq - 1 6',
	'{}',
	NULL,
	'{}',
	'Ask Alex why Black delays Be7 vs Nbd7 here.',
	'2026-12-18T00:00:00.000Z',
	'2026-12-18T00:00:00.000Z'
),
(
	'chap_najdorf_2',
	'cls_sicilian_basics',
	1,
	'Chapter 2: The d5 Outpost & e5 Break',
	'rnbqkb1r/1p3ppp/p2p1n2/4p3/3NP3/2N1B3/PPP2PPP/R2QKB1R w KQkq - 0 7',
	'{}',
	NULL,
	'{}',
	'Highlight the backward d6 pawn vs dynamic piece play.',
	'2026-12-18T00:00:00.000Z',
	'2026-12-18T00:00:00.000Z'
);

INSERT OR IGNORE INTO classroom_invites (
	classroom_id, student_id, invited_by_coach_id, status, created_at
) VALUES (
	'cls_sicilian_basics',
	'user_student_alex',
	'user_coach_jude',
	'pending',
	'2026-12-18T00:00:00.000Z'
);

INSERT OR IGNORE INTO homework_assignments (
	id, coach_id, student_id, slot_order, title, source_type, url, assigned_at
) VALUES
(
	'hw_alex_1',
	'user_coach_jude',
	'user_student_alex',
	0,
	'Najdorf Pawn Breaks Walkthrough',
	'youtube',
	'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
	'2026-12-18T00:00:00.000Z'
),
(
	'hw_alex_2',
	'user_coach_jude',
	'user_student_alex',
	1,
	'Lucena & Philidor Rook Endgames',
	'lichess_study',
	'https://lichess.org/study/example1',
	'2026-12-18T00:00:00.000Z'
),
(
	'hw_alex_3',
	'user_coach_jude',
	'user_student_alex',
	2,
	'Weekly Calculation Checklist',
	'google_doc',
	'https://docs.google.com/document/d/example',
	'2026-12-18T00:00:00.000Z'
),
(
	'hw_alex_4',
	'user_coach_jude',
	'user_student_alex',
	3,
	'Review Chapter 1: 6.Bg5 e6',
	'blunderville_game',
	'/analysis?chapter=chap_najdorf_1',
	'2026-12-18T00:00:00.000Z'
);

INSERT OR IGNORE INTO friendships (
	id, requester_id, addressee_id, status, created_at, updated_at
) VALUES (
	'fr_coach_alex',
	'user_coach_jude',
	'user_student_alex',
	'accepted',
	'2026-12-18T00:00:00.000Z',
	'2026-12-18T00:00:00.000Z'
);

INSERT OR IGNORE INTO classroom_participants_history (
	classroom_id, user_id, role_in_room, first_joined_at, last_joined_at
) VALUES (
	'cls_sicilian_basics',
	'user_student_alex',
	'student',
	'2026-12-18T00:00:00.000Z',
	'2026-12-18T00:00:00.000Z'
);

INSERT OR IGNORE INTO coach_homework_library (
	id, coach_id, student_id, title, source_type, url, notes, created_at
) VALUES (
	'hwlib_najdorf_guide',
	'user_coach_jude',
	NULL,
	'Najdorf Pawn Breaks Walkthrough',
	'youtube',
	'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
	'Reusable general tactical overview for intermediate students.',
	'2026-12-18T00:00:00.000Z'
);
