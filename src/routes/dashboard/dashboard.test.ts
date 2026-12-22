// @vitest-environment node
import { readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { actions as dashboardActions } from './+page.server';
import { actions as rosterActions } from '../roster/+page.server';
import { authenticateUser } from '$lib/server/auth/provisioning';
import {
	getCoachClassrooms,
	getCoachHomeworkSummary,
	getDashboardWorkspaceSnapshot,
	getFriendsSummary,
	getPendingInvites,
	getStudentClassroomHistory,
	getStudentHomework,
	isUserOnline
} from '$lib/server/dashboard/queries';
import { sanitizeHomeworkHref } from '$lib/utils/links';

const MIGRATION_0001 = readFileSync('migrations/0001_initial_schema.sql', 'utf8');
const MIGRATION_0002 = readFileSync('migrations/0002_collections_and_homework_v2.sql', 'utf8');
const MIGRATION_0003 = readFileSync('migrations/0003_profile_consent_and_elo.sql', 'utf8');
const MIGRATION_0004 = readFileSync('migrations/0004_guardian_and_recovery.sql', 'utf8');
const MIGRATION_0005 = readFileSync('migrations/0005_homework_completion.sql', 'utf8');
const MIGRATION_0006 = readFileSync('migrations/0006_chesstempo_profile.sql', 'utf8');
const MIGRATION_0007 = readFileSync('migrations/0007_collections_many_to_many.sql', 'utf8');
const MIGRATION_0008 = readFileSync('migrations/0008_streaks_and_daily_puzzle.sql', 'utf8');
const SEED_SQL = readFileSync('scripts/seed-local.sql', 'utf8');

function createTestEnv(): { platform: App.Platform; sqlite: DatabaseSync } {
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

	const platform = {
		env: {
			DB: db,
			CLASSROOM_DO: {} as DurableObjectNamespace,
			ASSETS: {} as Fetcher
		},
		ctx: {} as ExecutionContext,
		caches: {} as CacheStorage
	};

	return { platform, sqlite };
}

function makeFormRequest(fields: Record<string, string>): Request {
	const form = new FormData();
	for (const [k, v] of Object.entries(fields)) {
		form.set(k, v);
	}
	return new Request('http://localhost/dashboard', { method: 'POST', body: form });
}

describe('Dashboard Bento queries, actions, homework links & roster', () => {
	it('sanitizes homework URLs safely', () => {
		expect(sanitizeHomeworkHref('https://lichess.org/study/abc')).toEqual({
			href: 'https://lichess.org/study/abc',
			external: true
		});
		expect(sanitizeHomeworkHref('/analysis?chapter=1')).toEqual({
			href: '/analysis?chapter=1',
			external: false
		});
		expect(sanitizeHomeworkHref('javascript:alert(1)')).toBeNull();
		expect(sanitizeHomeworkHref('data:text/html,<script>')).toBeNull();
		expect(sanitizeHomeworkHref('//evil.com/phish')).toBeNull();
		expect(sanitizeHomeworkHref('   ')).toBeNull();
	});

	it('returns seeded invites, friends, online window, history, classrooms, and homework', async () => {
		const { platform } = createTestEnv();
		const db = platform.env.DB;

		const invites = await getPendingInvites(db, 'user_student_alex');
		expect(invites).toHaveLength(1);
		expect(invites[0].joinCode).toBe('CASTLE');

		const nowMs = Date.parse('2026-12-18T00:05:00.000Z');
		const friends = await getFriendsSummary(db, 'user_student_alex', nowMs);
		expect(friends.totalCount).toBe(1);
		expect(friends.onlineCount).toBe(1);
		expect(isUserOnline('2026-12-18T00:00:00.000Z', Date.parse('2026-12-18T00:15:00.000Z'))).toBe(
			false
		);

		const history = await getStudentClassroomHistory(db, 'user_student_alex');
		expect(history).toHaveLength(1);
		expect(history[0].coachDisplayName).toBe('Coach Jude');

		const coachRooms = await getCoachClassrooms(db, 'user_coach_jude');
		expect(coachRooms).toHaveLength(1);

		const homework = await getStudentHomework(db, 'user_student_alex');
		expect(homework.items).toHaveLength(4);
		expect(homework.totalActiveCount).toBe(4);
		expect(homework.items.map((h) => h.slot_order)).toEqual([0, 1, 2, 3]);

		const coachHw = await getCoachHomeworkSummary(db, 'user_coach_jude');
		expect(coachHw).toEqual({ managedStudentCount: 1, assignedCount: 4, libraryCount: 1 });
	});

	it('handles dashboard acceptInvite, dismissInvite, and joinCode actions', async () => {
		const { platform, sqlite } = createTestEnv();
		const student = (await authenticateUser(
			platform.env.DB,
			'student_alex',
			'blunderville-dev-123'
		))!;

		await expect(
			dashboardActions.acceptInvite({
				request: makeFormRequest({ classroomId: 'cls_sicilian_basics' }),
				locals: { user: student, sessionId: 's1', guest: null },
				platform
			} as unknown as Parameters<typeof dashboardActions.acceptInvite>[0])
		).rejects.toMatchObject({ status: 303, location: '/rooms/CASTLE' });

		const invRow = sqlite
			.prepare('SELECT status FROM classroom_invites WHERE classroom_id = ? AND student_id = ?')
			.get('cls_sicilian_basics', student.id) as { status: string };
		expect(invRow.status).toBe('accepted');

		// Reset invite to pending and test dismiss
		sqlite
			.prepare("UPDATE classroom_invites SET status = 'pending' WHERE classroom_id = ?")
			.run('cls_sicilian_basics');

		const dismissRes = await dashboardActions.dismissInvite({
			request: makeFormRequest({ classroomId: 'cls_sicilian_basics' }),
			locals: { user: student, sessionId: 's1', guest: null },
			platform
		} as unknown as Parameters<typeof dashboardActions.dismissInvite>[0]);
		expect(dismissRes).toEqual({ dismissed: 'cls_sicilian_basics' });

		// Join via code records history
		await expect(
			dashboardActions.joinCode({
				request: makeFormRequest({ code: 'castle' }),
				locals: { user: student, sessionId: 's1', guest: null },
				platform
			} as unknown as Parameters<typeof dashboardActions.joinCode>[0])
		).rejects.toMatchObject({ status: 303, location: '/rooms/CASTLE' });
	});

	it('enforces closed-pyramid provisioning on /roster actions', async () => {
		const { platform } = createTestEnv();
		const admin = (await authenticateUser(platform.env.DB, 'admin_jude', 'blunderville-dev-123'))!;
		const coach = (await authenticateUser(platform.env.DB, 'coach_jude', 'blunderville-dev-123'))!;

		// Coach creates a student
		const createStudentRes = await rosterActions.createStudent({
			request: makeFormRequest({
				username: 'student_maya',
				displayName: 'Maya',
				password: 'maya-password-1'
			}),
			locals: { user: coach, sessionId: 's_coach', guest: null },
			platform
		} as unknown as Parameters<typeof rosterActions.createStudent>[0]);
		expect(createStudentRes).toMatchObject({
			section: 'student',
			success: 'Created student @student_maya.'
		});

		// Coach cannot create a coach (403)
		await expect(
			rosterActions.createCoach({
				request: makeFormRequest({
					username: 'coach_illegal',
					displayName: 'Illegal',
					password: 'password123'
				}),
				locals: { user: coach, sessionId: 's_coach', guest: null },
				platform
			} as unknown as Parameters<typeof rosterActions.createCoach>[0])
		).rejects.toMatchObject({ status: 403 });

		// Admin creates a coach
		const createCoachRes = await rosterActions.createCoach({
			request: makeFormRequest({
				username: 'coach_beta',
				displayName: 'Coach Beta',
				password: 'beta-password-1',
				alsoStudent: 'on'
			}),
			locals: { user: admin, sessionId: 's_admin', guest: null },
			platform
		} as unknown as Parameters<typeof rosterActions.createCoach>[0]);
		expect(createCoachRes).toMatchObject({
			section: 'coach',
			success: 'Created coach @coach_beta.'
		});
	});

	it('returns savedStudiesCount and cached ratingHighlight from getDashboardWorkspaceSnapshot', async () => {
		const { platform, sqlite } = createTestEnv();
		const student = (await authenticateUser(platform.env.DB, 'student_alex', 'blunderville-dev-123'))!;

		sqlite
			.prepare(
				`INSERT INTO saved_studies (id, user_id, folder_id, source_classroom_id, title, description, chapters_json, created_at, updated_at)
				 VALUES ('std_snap_1', ?, NULL, NULL, 'Snap Test', '', '[]', '2026-12-22T00:00:00.000Z', '2026-12-22T00:00:00.000Z')`
			)
			.run(student.id);

		sqlite
			.prepare(
				`INSERT INTO external_ratings_cache (user_id, platform, handle, current_ratings_json, history_json, fetched_at)
				 VALUES (?, 'lichess', 'alex_li', ?, '[]', '2026-12-22T00:00:00.000Z')`
			)
			.run(
				student.id,
				JSON.stringify([
					{ control: 'rapid', label: 'Rapid', rating: 1580 },
					{ control: 'puzzle', label: 'Puzzle', rating: 1845 }
				])
			);

		const snap = await getDashboardWorkspaceSnapshot(platform.env.DB, student);
		expect(snap.savedStudiesCount).toBe(1);
		expect(snap.ratingHighlight).toEqual({
			platform: 'Lichess',
			label: 'Puzzle',
			rating: 1845,
			secondaryLabel: 'Rapid',
			secondaryRating: 1580
		});
	});
});
