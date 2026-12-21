// @vitest-environment node
import { readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { POST as rerollCodePost } from '../api/host/reroll-code/+server';
import { authenticateUser, createCoachAccount } from '$lib/server/auth/provisioning';
import { getPendingInvites } from '$lib/server/dashboard/queries';
import {
	HostLaunchError,
	launchHostedClassroom,
	loadHostLaunchpadData
} from '$lib/server/host/service';
import { isValidJoinCode } from '$lib/server/rooms/joinCode';
import { parseClassroomSettings } from '$lib/types/db';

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

describe('Host Launchpad (settings, reroll, launch & permissions)', () => {
	it('parses ClassroomSettings with played_only default and legacy showWrittenMoves mapping', () => {
		const empty = parseClassroomSettings('{}');
		expect(empty.studentMoveVisibility).toBe('played_only');
		expect(empty.followCoachDefault).toBe(true);

		const legacyHidden = parseClassroomSettings(JSON.stringify({ showWrittenMoves: false }));
		expect(legacyHidden.studentMoveVisibility).toBe('hidden');

		const legacyFull = parseClassroomSettings(JSON.stringify({ showWrittenMoves: true }));
		expect(legacyFull.studentMoveVisibility).toBe('full');

		const explicit = parseClassroomSettings(
			JSON.stringify({ studentMoveVisibility: 'played_only', guestCanMove: false })
		);
		expect(explicit.studentMoveVisibility).toBe('played_only');
		expect(explicit.guestCanMove).toBe(false);
	});

	it('enforces coach role on POST /api/host/reroll-code and returns a valid 6-char code', async () => {
		const { platform } = createTestEnv();
		const db = platform.env.DB;
		const student = (await authenticateUser(db, 'student_alex', 'blunderville-dev-123'))!;
		const coach = (await authenticateUser(db, 'coach_jude', 'blunderville-dev-123'))!;

		const unauthRes = await rerollCodePost({
			locals: { user: null, sessionId: null, guest: null },
			platform
		} as Parameters<typeof rerollCodePost>[0]);
		expect(unauthRes.status).toBe(401);

		const studentRes = await rerollCodePost({
			locals: { user: student, sessionId: 's1', guest: null },
			platform
		} as Parameters<typeof rerollCodePost>[0]);
		expect(studentRes.status).toBe(403);

		const coachRes = await rerollCodePost({
			locals: { user: coach, sessionId: 's2', guest: null },
			platform
		} as Parameters<typeof rerollCodePost>[0]);
		expect(coachRes.status).toBe(200);
		const body = (await coachRes.json()) as { joinCode: string };
		expect(isValidJoinCode(body.joinCode)).toBe(true);
	});

	it('launches a brand-new room with Chapter 1, live status, coach history, and pending invites', async () => {
		const { platform, sqlite } = createTestEnv();
		const db = platform.env.DB;
		const coach = (await authenticateUser(db, 'coach_jude', 'blunderville-dev-123'))!;
		const student = (await authenticateUser(db, 'student_alex', 'blunderville-dev-123'))!;

		const launchpad = await loadHostLaunchpadData(db, coach, null);
		expect(launchpad.selectedClassroomId).toBeNull();
		expect(launchpad.students.some((s) => s.id === student.id)).toBe(true);

		const result = await launchHostedClassroom(db, coach, {
			classroomId: null,
			title: 'Endgame Lab',
			description: 'Lucena and Philidor',
			visibility: 'invite_only',
			joinCode: 'K7M9P2',
			inviteStudentIds: [student.id]
		});

		expect(result.joinCode).toBe('K7M9P2');
		expect(result.invitedCount).toBe(1);

		const clsRow = sqlite
			.prepare(`SELECT status, visibility, join_code, active_chapter_id FROM classrooms WHERE id = ?`)
			.get(result.classroomId) as {
			status: string;
			visibility: string;
			join_code: string;
			active_chapter_id: string;
		};
		expect(clsRow.status).toBe('live');
		expect(clsRow.visibility).toBe('invite_only');
		expect(clsRow.join_code).toBe('K7M9P2');
		expect(clsRow.active_chapter_id).toBeTruthy();

		const chapters = sqlite
			.prepare(`SELECT title, move_tree_json FROM classroom_chapters WHERE classroom_id = ?`)
			.all(result.classroomId) as Array<{ title: string; move_tree_json: string }>;
		expect(chapters).toHaveLength(1);
		expect(chapters[0].title).toBe('Chapter 1');
		expect(JSON.parse(chapters[0].move_tree_json).version).toBe(1);

		const invites = await getPendingInvites(db, student.id);
		expect(invites.some((inv) => inv.classroomId === result.classroomId)).toBe(true);
	});

	it('re-hosts existing classroom with rerolled code, preserves chapters, and blocks non-owners/collisions', async () => {
		const { platform, sqlite } = createTestEnv();
		const db = platform.env.DB;
		const admin = (await authenticateUser(db, 'admin_jude', 'blunderville-dev-123'))!;
		const coachA = (await authenticateUser(db, 'coach_jude', 'blunderville-dev-123'))!;
		const student = (await authenticateUser(db, 'student_alex', 'blunderville-dev-123'))!;
		const coachB = await createCoachAccount(db, admin, {
			username: 'coach_rival',
			displayName: 'Coach Rival',
			password: 'password-1234'
		});

		await expect(
			launchHostedClassroom(db, student, {
				classroomId: null,
				title: 'Illegal',
				description: '',
				visibility: 'public',
				joinCode: 'Q3W4E5',
				inviteStudentIds: []
			})
		).rejects.toMatchObject({ status: 403 });

		await expect(
			launchHostedClassroom(db, coachB, {
				classroomId: 'cls_sicilian_basics',
				title: 'Hijack',
				description: '',
				visibility: 'public',
				joinCode: 'Q3W4E5',
				inviteStudentIds: []
			})
		).rejects.toMatchObject({ status: 403 });

		// Mark existing invite dismissed, then verify re-hosting resets it to pending
		sqlite
			.prepare(`UPDATE classroom_invites SET status = 'dismissed' WHERE classroom_id = ? AND student_id = ?`)
			.run('cls_sicilian_basics', student.id);

		const rehosted = await launchHostedClassroom(db, coachA, {
			classroomId: 'cls_sicilian_basics',
			title: 'Sicilian Najdorf Live',
			description: 'Updated description',
			visibility: 'public',
			joinCode: 'NAJD23',
			inviteStudentIds: [student.id]
		});
		expect(rehosted.joinCode).toBe('NAJD23');

		const chapters = sqlite
			.prepare(`SELECT id FROM classroom_chapters WHERE classroom_id = 'cls_sicilian_basics'`)
			.all();
		expect(chapters).toHaveLength(2);

		const pending = await getPendingInvites(db, student.id);
		expect(pending.some((inv) => inv.classroomId === 'cls_sicilian_basics' && inv.joinCode === 'NAJD23')).toBe(
			true
		);

		// Collision with NAJD23 from a new room returns 409
		let caught: unknown = null;
		try {
			await launchHostedClassroom(db, coachA, {
				classroomId: null,
				title: 'Collision Room',
				description: '',
				visibility: 'public',
				joinCode: 'NAJD23',
				inviteStudentIds: []
			});
		} catch (err) {
			caught = err;
		}
		expect(caught).toBeInstanceOf(HostLaunchError);
		expect((caught as HostLaunchError).status).toBe(409);
	});

	it('persists Lock All and Unlock All host safety presets into classrooms.settings_json', async () => {
		const { platform, sqlite } = createTestEnv();
		const db = platform.env.DB;
		const coach = (await authenticateUser(db, 'coach_jude', 'blunderville-dev-123'))!;

		const locked = await launchHostedClassroom(db, coach, {
			classroomId: null,
			title: 'Lecture Room',
			description: '',
			visibility: 'public',
			joinCode: 'LECT23',
			inviteStudentIds: [],
			accessPreset: 'lock_all'
		});
		const lockedRow = sqlite
			.prepare(`SELECT settings_json FROM classrooms WHERE id = ?`)
			.get(locked.classroomId) as { settings_json: string };
		const lockedSettings = parseClassroomSettings(lockedRow.settings_json);
		expect(lockedSettings.allowStudentMoves).toBe(false);
		expect(lockedSettings.allowStudentNotations).toBe(false);
		expect(lockedSettings.chatMuted).toBe(true);

		const unlocked = await launchHostedClassroom(db, coach, {
			classroomId: null,
			title: 'Workshop Room',
			description: '',
			visibility: 'public',
			joinCode: 'WRK234',
			inviteStudentIds: [],
			accessPreset: 'unlock_all'
		});
		const unlockedRow = sqlite
			.prepare(`SELECT settings_json FROM classrooms WHERE id = ?`)
			.get(unlocked.classroomId) as { settings_json: string };
		const unlockedSettings = parseClassroomSettings(unlockedRow.settings_json);
		expect(unlockedSettings.allowStudentMoves).toBe(true);
		expect(unlockedSettings.allowStudentFreeEdit).toBe(true);
		expect(unlockedSettings.allowEngineEval).toBe(true);
		expect(unlockedSettings.studentMoveVisibility).toBe('full');
	});
});
