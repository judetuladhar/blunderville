// @vitest-environment node
import { pbkdf2Sync } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { mapUserRow, parseJsonSafe } from './client';
import type { UserRow } from '$lib/types/db';

const MIGRATION_0001 = readFileSync('migrations/0001_initial_schema.sql', 'utf8');
const MIGRATION_0002 = readFileSync('migrations/0002_collections_and_homework_v2.sql', 'utf8');
const MIGRATION_0003 = readFileSync('migrations/0003_profile_consent_and_elo.sql', 'utf8');
const MIGRATION_0004 = readFileSync('migrations/0004_guardian_and_recovery.sql', 'utf8');
const MIGRATION_0005 = readFileSync('migrations/0005_homework_completion.sql', 'utf8');
const MIGRATION_0006 = readFileSync('migrations/0006_chesstempo_profile.sql', 'utf8');
const MIGRATION_0007 = readFileSync('migrations/0007_collections_many_to_many.sql', 'utf8');
const MIGRATION_0008 = readFileSync('migrations/0008_streaks_and_daily_puzzle.sql', 'utf8');
const SEED_SQL = readFileSync('scripts/seed-local.sql', 'utf8');

function createTestDb(): DatabaseSync {
	const db = new DatabaseSync(':memory:');
	db.exec('PRAGMA foreign_keys = ON;');
	db.exec(MIGRATION_0001);
	db.exec(MIGRATION_0002);
	db.exec(MIGRATION_0003);
	db.exec(MIGRATION_0004);
	db.exec(MIGRATION_0005);
	db.exec(MIGRATION_0006);
	db.exec(MIGRATION_0007);
	db.exec(MIGRATION_0008);
	return db;
}

describe('D1 Schema v1 & Local Seed', () => {
	it('creates all 16 expected tables', () => {
		const db = createTestDb();
		const tables = db
			.prepare(
				"SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
			)
			.all() as Array<{ name: string }>;

		expect(tables.map((t) => t.name)).toEqual([
			'classroom_chapters',
			'classroom_invites',
			'classroom_participants_history',
			'classrooms',
			'coach_homework_library',
			'coach_students',
			'collection_items',
			'connection_requests',
			'daily_puzzle_cache',
			'daily_puzzle_solves',
			'external_ratings_cache',
			'favorited_games',
			'friendships',
			'homework_assignments',
			'lesson_notes',
			'saved_studies',
			'sessions',
			'study_folders',
			'user_streaks',
			'users'
		]);
	});

	it('applies scripts/seed-local.sql idempotently with expected counts and PBKDF2 hashes', () => {
		const db = createTestDb();
		db.exec(SEED_SQL);
		db.exec(SEED_SQL);

		const count = (table: string): number => {
			const row = db.prepare(`SELECT COUNT(*) AS cnt FROM ${table}`).get() as { cnt: number };
			return row.cnt;
		};

		expect(count('users')).toBe(3);
		expect(count('coach_students')).toBe(1);
		expect(count('classrooms')).toBe(1);
		expect(count('classroom_chapters')).toBe(2);
		expect(count('classroom_invites')).toBe(1);
		expect(count('homework_assignments')).toBe(4);

		const chapter = db
			.prepare('SELECT coach_notes FROM classroom_chapters WHERE id = ?')
			.get('chap_najdorf_1') as { coach_notes: string };
		expect(chapter.coach_notes).toContain('Be7');

		const users = db
			.prepare('SELECT username, password_hash FROM users')
			.all() as Array<{ username: string; password_hash: string }>;

		for (const u of users) {
			const parts = u.password_hash.split('$');
			expect(parts).toHaveLength(4);
			expect(parts[0]).toBe('pbkdf2_sha256');
			expect(parts[1]).toBe('100000');

			const salt = Buffer.from(parts[2], 'base64url');
			const derived = pbkdf2Sync('blunderville-dev-123', salt, 100000, 32, 'sha256').toString(
				'base64url'
			);
			expect(derived).toBe(parts[3]);
		}
	});

	it('enforces COLLATE NOCASE uniqueness on username and join_code', () => {
		const db = createTestDb();
		db.exec(SEED_SQL);

		expect(() => {
			db.prepare(
				`INSERT INTO users (id, username, display_name, password_hash, created_at, updated_at)
				 VALUES ('u_dup', 'ADMIN_JUDE', 'Dup', 'hash', '2026-12-18T00:00:00Z', '2026-12-18T00:00:00Z')`
			).run();
		}).toThrow();

		expect(() => {
			db.prepare(
				`INSERT INTO classrooms (id, coach_id, title, join_code, created_at, updated_at)
				 VALUES ('cls_dup', 'user_coach_jude', 'Dup', 'castle', '2026-12-18T00:00:00Z', '2026-12-18T00:00:00Z')`
			).run();
		}).toThrow();
	});

	it('prevents self-friendships and duplicate reversed friendship pairs', () => {
		const db = createTestDb();
		db.exec(SEED_SQL);

		expect(() => {
			db.prepare(
				`INSERT INTO friendships (id, requester_id, addressee_id, status, created_at, updated_at)
				 VALUES ('fr_self', 'user_coach_jude', 'user_coach_jude', 'pending', '2026-12-18T00:00:00Z', '2026-12-18T00:00:00Z')`
			).run();
		}).toThrow();

		db.prepare(
			`INSERT INTO friendships (id, requester_id, addressee_id, status, created_at, updated_at)
			 VALUES ('fr_1', 'user_admin_jude', 'user_student_alex', 'accepted', '2026-12-18T00:00:00Z', '2026-12-18T00:00:00Z')`
		).run();

		expect(() => {
			db.prepare(
				`INSERT INTO friendships (id, requester_id, addressee_id, status, created_at, updated_at)
				 VALUES ('fr_2', 'user_student_alex', 'user_admin_jude', 'pending', '2026-12-18T00:00:00Z', '2026-12-18T00:00:00Z')`
			).run();
		}).toThrow();
	});

	it('cascades deletes to sessions and classroom_chapters', () => {
		const db = createTestDb();
		db.exec(SEED_SQL);

		db.prepare(
			`INSERT INTO sessions (id, user_id, expires_at, created_at)
			 VALUES ('sess_hash_1', 'user_student_alex', 9999999999999, '2026-12-18T00:00:00Z')`
		).run();

		db.prepare('DELETE FROM users WHERE id = ?').run('user_student_alex');
		const sessionsLeft = db
			.prepare('SELECT COUNT(*) AS cnt FROM sessions WHERE user_id = ?')
			.get('user_student_alex') as { cnt: number };
		expect(sessionsLeft.cnt).toBe(0);

		db.prepare('DELETE FROM classrooms WHERE id = ?').run('cls_sicilian_basics');
		const chaptersLeft = db
			.prepare('SELECT COUNT(*) AS cnt FROM classroom_chapters WHERE classroom_id = ?')
			.get('cls_sicilian_basics') as { cnt: number };
		expect(chaptersLeft.cnt).toBe(0);
	});

	it('maps UserRow to domain User and safely parses JSON', () => {
		const db = createTestDb();
		db.exec(SEED_SQL);

		const row = db
			.prepare('SELECT * FROM users WHERE id = ?')
			.get('user_coach_jude') as unknown as UserRow;
		const user = mapUserRow(row);

		expect(user.id).toBe('user_coach_jude');
		expect(user.roles).toEqual({ isAdmin: false, isCoach: true, isStudent: true });
		expect(user.themePrefs).toEqual({ mode: 'light' });
		expect(parseJsonSafe('{invalid', { ok: false })).toEqual({ ok: false });
	});
});
