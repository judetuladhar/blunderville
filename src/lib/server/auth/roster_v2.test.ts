// @vitest-environment node
import { readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { shouldPreventCaching } from '../../../hooks.server';
import { ensureUserConnectCode, isValidConnectCode, normalizeConnectCode } from './connectCode';
import {
	adminLinkCoachStudent,
	authenticateUser,
	createCoachAccount,
	requestConnectionByCode,
	respondToConnectionRequest,
	setUserCoachRole,
	unlinkStudentFromCoach
} from './provisioning';
import {
	getCoachAssignedHomeworkOverview,
	getStudentHomework
} from '$lib/server/dashboard/queries';

const MIGRATION_0001 = readFileSync('migrations/0001_initial_schema.sql', 'utf8');
const MIGRATION_0002 = readFileSync('migrations/0002_collections_and_homework_v2.sql', 'utf8');
const MIGRATION_0003 = readFileSync('migrations/0003_profile_consent_and_elo.sql', 'utf8');
const MIGRATION_0004 = readFileSync('migrations/0004_guardian_and_recovery.sql', 'utf8');
const MIGRATION_0005 = readFileSync('migrations/0005_homework_completion.sql', 'utf8');
const MIGRATION_0006 = readFileSync('migrations/0006_chesstempo_profile.sql', 'utf8');
const MIGRATION_0007 = readFileSync('migrations/0007_collections_many_to_many.sql', 'utf8');
const MIGRATION_0008 = readFileSync('migrations/0008_streaks_and_daily_puzzle.sql', 'utf8');
const SEED_SQL = readFileSync('scripts/seed-local.sql', 'utf8');

function createD1Shim(): { db: D1Database; sqlite: DatabaseSync } {
	const sqlite = new DatabaseSync(':memory:');
	sqlite.exec('PRAGMA foreign_keys = ON;');
	sqlite.exec(MIGRATION_0001);
	sqlite.exec(MIGRATION_0002);
	sqlite.exec(MIGRATION_0003);
	sqlite.exec(MIGRATION_0004);
	sqlite.exec(MIGRATION_0005);
	sqlite.exec(MIGRATION_0008);
	sqlite.exec(SEED_SQL);

	const makeStmt = (sql: string, bound: SQLInputValue[] = []) => ({
		bind(...params: unknown[]) {
			return makeStmt(sql, params as SQLInputValue[]);
		},
		async first<T>() {
			const row = sqlite.prepare(sql).get(...bound) as T | undefined;
			return row ?? null;
		},
		async all<T>() {
			const results = sqlite.prepare(sql).all(...bound) as T[];
			return { results, success: true, meta: {} };
		},
		async run() {
			const info = sqlite.prepare(sql).run(...bound);
			return { success: true, meta: { changes: info.changes } };
		}
	});

	const db = {
		prepare(sql: string) {
			return makeStmt(sql);
		}
	} as unknown as D1Database;

	return { db, sqlite };
}

describe('Milestone 1.5.1: Cache Policy, Connect Codes, Role/Link Controls & Multi-Coach Homework', () => {
	it('enforces no-store caching on protected routes and cookie-bearing requests', () => {
		expect(shouldPreventCaching('/dashboard', false)).toBe(true);
		expect(shouldPreventCaching('/roster', false)).toBe(true);
		expect(shouldPreventCaching('/rooms/CASTLE', false)).toBe(true);
		expect(shouldPreventCaching('/', true)).toBe(true);
		expect(shouldPreventCaching('/', false)).toBe(false);
	});

	it('normalizes connect codes and lazily backfills missing codes', async () => {
		const { db, sqlite } = createD1Shim();

		expect(normalizeConnectCode(' bv-std-892 ')).toBe('BVSTD892');
		expect(isValidConnectCode('BVSTD892')).toBe(true);
		expect(isValidConnectCode('BVSTD01I')).toBe(false);

		sqlite.prepare('UPDATE users SET connect_code = NULL WHERE id = ?').run('user_student_alex');
		const backfilled = await ensureUserConnectCode(db, 'user_student_alex');
		expect(isValidConnectCode(backfilled)).toBe(true);
	});

	it('allows admins to promote/demote coaches and blocks non-admins', async () => {
		const { db } = createD1Shim();
		const admin = (await authenticateUser(db, 'admin_jude', 'blunderville-dev-123'))!;
		const coach = (await authenticateUser(db, 'coach_jude', 'blunderville-dev-123'))!;

		const promoted = await setUserCoachRole(db, admin, 'user_student_alex', true);
		expect(promoted.roles.isCoach).toBe(true);

		const demoted = await setUserCoachRole(db, admin, 'user_student_alex', false);
		expect(demoted.roles.isCoach).toBe(false);

		await expect(
			setUserCoachRole(db, coach, 'user_student_alex', true)
		).rejects.toMatchObject({ status: 403 });
	});

	it('unlinks a student without deleting friendships and allows admin re-link', async () => {
		const { db, sqlite } = createD1Shim();
		const admin = (await authenticateUser(db, 'admin_jude', 'blunderville-dev-123'))!;
		const coach = (await authenticateUser(db, 'coach_jude', 'blunderville-dev-123'))!;

		await unlinkStudentFromCoach(db, coach, coach.id, 'user_student_alex');

		const linkRow = sqlite
			.prepare('SELECT COUNT(*) AS cnt FROM coach_students WHERE coach_id = ? AND student_id = ?')
			.get(coach.id, 'user_student_alex') as { cnt: number };
		expect(linkRow.cnt).toBe(0);

		const friendRow = sqlite
			.prepare("SELECT COUNT(*) AS cnt FROM friendships WHERE id = 'fr_coach_alex'")
			.get() as { cnt: number };
		expect(friendRow.cnt).toBe(1);

		await adminLinkCoachStudent(db, admin, coach.id, 'user_student_alex');
		const relinked = sqlite
			.prepare('SELECT COUNT(*) AS cnt FROM coach_students WHERE coach_id = ? AND student_id = ?')
			.get(coach.id, 'user_student_alex') as { cnt: number };
		expect(relinked.cnt).toBe(1);
	});

	it('supports bidirectional coach_student connection requests via connect_code', async () => {
		const { db, sqlite } = createD1Shim();
		const admin = (await authenticateUser(db, 'admin_jude', 'blunderville-dev-123'))!;
		const coachB = await createCoachAccount(db, admin, {
			username: 'coach_beta',
			displayName: 'Coach Beta',
			password: 'beta-password-1'
		});
		const student = (await authenticateUser(db, 'student_alex', 'blunderville-dev-123'))!;

		// Student initiates coach_student request using Coach B's connect code
		const req = await requestConnectionByCode(db, student, coachB.connectCode!, 'coach_student');
		await respondToConnectionRequest(db, coachB, req.id, true);

		const linked = sqlite
			.prepare('SELECT COUNT(*) AS cnt FROM coach_students WHERE coach_id = ? AND student_id = ?')
			.get(coachB.id, student.id) as { cnt: number };
		expect(linked.cnt).toBe(1);
	});

	it('isolates homework by coach_id and returns active student preview + totalActiveCount > 4', async () => {
		const { db, sqlite } = createD1Shim();
		const admin = (await authenticateUser(db, 'admin_jude', 'blunderville-dev-123'))!;
		const coachB = await createCoachAccount(db, admin, {
			username: 'coach_gamma',
			displayName: 'Coach Gamma',
			password: 'gamma-password-1'
		});

		// Coach B assigns 2 active items and 1 inactive item to student_alex
		sqlite
			.prepare(
				`INSERT INTO homework_assignments (id, coach_id, student_id, slot_order, title, source_type, url, assigned_at, is_active)
				 VALUES
				 ('hw_b1', ?, 'user_student_alex', 4, 'Gamma Rook Endgames', 'youtube', 'https://youtube.com/watch?v=1', '2026-12-18T01:00:00Z', 1),
				 ('hw_b2', ?, 'user_student_alex', 5, 'Gamma Pawn Structure', 'external', 'https://example.com/pawns', '2026-12-18T01:00:00Z', 1),
				 ('hw_b3', ?, 'user_student_alex', 6, 'Archived Item', 'external', 'https://example.com/old', '2026-12-18T01:00:00Z', 0)`
			)
			.run(coachB.id, coachB.id, coachB.id);

		const preview = await getStudentHomework(db, 'user_student_alex');
		expect(preview.items).toHaveLength(4);
		expect(preview.totalActiveCount).toBe(6);

		const coachAItems = await getCoachAssignedHomeworkOverview(db, 'user_coach_jude');
		const coachBItems = await getCoachAssignedHomeworkOverview(db, coachB.id);
		expect(coachAItems).toHaveLength(4);
		expect(coachBItems).toHaveLength(2);
		expect(coachBItems.every((item) => item.title.startsWith('Gamma'))).toBe(true);
	});
});
