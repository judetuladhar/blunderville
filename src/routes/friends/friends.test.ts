// @vitest-environment node
import { readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { ensureUserConnectCode } from '$lib/server/auth/connectCode';
import { authenticateUser, createCoachAccount } from '$lib/server/auth/provisioning';
import {
	inviteUserToLiveRoom,
	loadFriendsDirectory,
	removeFriendConnection,
	respondToIncomingRequest,
	sendConnectionRequest,
	unlinkCoachOrStudent
} from '$lib/server/friends/service';
import { enableKidMode } from '$lib/server/profile/service';
import { filterConnectionEntries } from '$lib/types/friends';
import { generateQrSvg } from '$lib/utils/qrSvg';

const MIGRATION_0001 = readFileSync('migrations/0001_initial_schema.sql', 'utf8');
const MIGRATION_0002 = readFileSync('migrations/0002_collections_and_homework_v2.sql', 'utf8');
const MIGRATION_0003 = readFileSync('migrations/0003_profile_consent_and_elo.sql', 'utf8');
const MIGRATION_0004 = readFileSync('migrations/0004_guardian_and_recovery.sql', 'utf8');
const MIGRATION_0005 = readFileSync('migrations/0005_homework_completion.sql', 'utf8');
const MIGRATION_0006 = readFileSync('migrations/0006_chesstempo_profile.sql', 'utf8');
const MIGRATION_0007 = readFileSync('migrations/0007_collections_many_to_many.sql', 'utf8');
const MIGRATION_0008 = readFileSync('migrations/0008_streaks_and_daily_puzzle.sql', 'utf8');
const SEED_SQL = readFileSync('scripts/seed-local.sql', 'utf8');

function createTestDb(): { db: D1Database; sqlite: DatabaseSync } {
	const sqlite = new DatabaseSync(':memory:');
	sqlite.exec('PRAGMA foreign_keys = ON;');
	sqlite.exec(MIGRATION_0001);
	sqlite.exec(MIGRATION_0002);
	sqlite.exec(MIGRATION_0003);
	sqlite.exec(MIGRATION_0004);
	sqlite.exec(MIGRATION_0005);
	sqlite.exec(MIGRATION_0008);
	sqlite.exec(SEED_SQL);

	const db = {
		prepare(sql: string) {
			return {
				bind(...params: SQLInputValue[]) {
					return {
						first: async <T>() => (sqlite.prepare(sql).get(...params) as T | undefined) ?? null,
						all: async <T>() => ({ results: sqlite.prepare(sql).all(...params) as T[] }),
						run: async () => sqlite.prepare(sql).run(...params)
					};
				}
			};
		}
	} as unknown as D1Database;

	return { db, sqlite };
}

describe('Milestone 3.3: Friends Directory, QR SVG, Kid Mode & Live Invites', () => {
	it('sends requests by Connect Code & @username, rejects self/duplicates, and accepts friend/coach_student links', async () => {
		const { db, sqlite } = createTestDb();
		const admin = (await authenticateUser(db, 'admin_jude', 'blunderville-dev-123'))!;
		const coachB = await createCoachAccount(db, admin, {
			username: 'coach_elena',
			displayName: 'Coach Elena',
			password: 'coach-password-123',
			alsoStudent: true
		});
		const student = (await authenticateUser(db, 'student_alex', 'blunderville-dev-123'))!;
		const studentCode = await ensureUserConnectCode(db, student.id);

		// Self-request rejected
		await expect(sendConnectionRequest(db, student, studentCode, 'friend')).rejects.toMatchObject({
			status: 400
		});

		// Send friend request by @username
		const friendReq = await sendConnectionRequest(db, coachB, `@${student.username}`, 'friend');
		await expect(
			sendConnectionRequest(db, coachB, studentCode, 'friend')
		).rejects.toMatchObject({ status: 409 });

		await respondToIncomingRequest(db, student, friendReq.id, true);

		// Send coach_student request by Connect Code -> default allow_password_reset = 0
		const coachReq = await sendConnectionRequest(db, coachB, studentCode, 'coach_student');
		await respondToIncomingRequest(db, student, coachReq.id, true);

		const linkRow = sqlite
			.prepare(
				`SELECT allow_password_reset FROM coach_students WHERE coach_id = ? AND student_id = ?`
			)
			.get(coachB.id, student.id) as { allow_password_reset: number } | undefined;
		expect(linkRow?.allow_password_reset).toBe(0);

		const dir = await loadFriendsDirectory(db, student);
		const elenaEntry = dir.entries.find((e) => e.id === coachB.id);
		expect(elenaEntry?.isFriend).toBe(true);
		expect(elenaEntry?.isMyCoach).toBe(true);
	});

	it('enforces Kid Mode guardian verification on removals and protects creating coach unlink', async () => {
		const { db } = createTestDb();
		const admin = (await authenticateUser(db, 'admin_jude', 'blunderville-dev-123'))!;
		const friendUser = await createCoachAccount(db, admin, {
			username: 'friend_sam',
			displayName: 'Sam Friend',
			password: 'sam-password-123',
			alsoStudent: true
		});
		const student = (await authenticateUser(db, 'student_alex', 'blunderville-dev-123'))!;
		const req = await sendConnectionRequest(db, friendUser, student.username, 'friend');
		await respondToIncomingRequest(db, student, req.id, true);

		await enableKidMode(db, student.id, 'guardian-pin-999');
		const lockedStudent = (await authenticateUser(db, 'student_alex', 'blunderville-dev-123'))!;

		// Removing friend without guardian password fails
		await expect(removeFriendConnection(db, lockedStudent, friendUser.id)).rejects.toMatchObject({
			status: 403
		});

		// Unlinking creating coach is forbidden even with guardian password while Kid Mode is active
		await expect(
			unlinkCoachOrStudent(
				db,
				lockedStudent,
				lockedStudent.createdByUserId ?? 'user_coach_jude',
				'guardian-pin-999'
			)
		).rejects.toMatchObject({ status: 403 });

		// Valid guardian password removes friend cleanly
		await expect(
			removeFriendConnection(db, lockedStudent, friendUser.id, 'guardian-pin-999')
		).resolves.toBeUndefined();
	});

	it('filters directory entries by query, group, online status, and Elo range', () => {
		const sample = [
			{
				id: '1',
				username: 'gm_hikaru',
				displayName: 'Hikaru Nakamura',
				elo: 2800,
				isCoach: true,
				isStudent: false,
				isFriend: true,
				isMyCoach: true,
				isMyStudent: false,
				online: true,
				lastSeenAt: new Date().toISOString()
			},
			{
				id: '2',
				username: 'club_maya',
				displayName: 'Maya Lin',
				elo: 1450,
				isCoach: false,
				isStudent: true,
				isFriend: true,
				isMyCoach: false,
				isMyStudent: true,
				online: false,
				lastSeenAt: null
			}
		];

		expect(
			filterConnectionEntries(sample, {
				query: 'hikaru',
				group: 'coaches',
				onlineOnly: true,
				minElo: '2500',
				maxElo: '3000'
			}).map((e) => e.id)
		).toEqual(['1']);

		expect(
			filterConnectionEntries(sample, {
				query: '',
				group: 'students',
				onlineOnly: false,
				minElo: '1200',
				maxElo: '1600'
			}).map((e) => e.id)
		).toEqual(['2']);
	});

	it('generates scannable ISO/IEC 18004 QR SVGs with quiet zone, light background, and finder patterns', () => {
		const qr = generateQrSvg('https://blunderville.com/friends?connect=BV7K4M9P');
		expect(qr.quietZone).toBe(4);
		expect(qr.size).toBe(qr.version * 4 + 17);
		expect(qr.svg).toContain(`viewBox="0 0 ${qr.size + 8} ${qr.size + 8}"`);
		expect(qr.svg).toContain('<rect width="');
		expect(qr.svg).toContain('fill="#ffffff"');
		expect(qr.svg).toContain('fill="#18181b"');

		// Verify 7x7 finder outer ring at top-left (0,0), top-right (0,size-7), bottom-left (size-7,0)
		for (const [tr, tc] of [
			[0, 0],
			[0, qr.size - 7],
			[qr.size - 7, 0]
		]) {
			expect(qr.matrix[tr][tc]).toBe(true);
			expect(qr.matrix[tr + 3][tc + 3]).toBe(true);
			expect(qr.matrix[tr + 1][tc + 1]).toBe(false);
		}
	});

	it('creates idempotent pending live-room invites from /friends', async () => {
		const { db, sqlite } = createTestDb();
		const coach = (await authenticateUser(db, 'coach_jude', 'blunderville-dev-123'))!;
		const student = (await authenticateUser(db, 'student_alex', 'blunderville-dev-123'))!;

		sqlite
			.prepare(`UPDATE classrooms SET status = 'live' WHERE id = 'cls_sicilian_basics'`)
			.run();

		const first = await inviteUserToLiveRoom(db, coach, 'cls_sicilian_basics', student.id);
		expect(first.joinCode).toBe('CASTLE');

		// Re-inviting updates cleanly without unique constraint error
		const second = await inviteUserToLiveRoom(db, coach, 'cls_sicilian_basics', student.id);
		expect(second.joinCode).toBe('CASTLE');

		const row = sqlite
			.prepare(
				`SELECT status FROM classroom_invites WHERE classroom_id = 'cls_sicilian_basics' AND student_id = ?`
			)
			.get(student.id) as { status: string } | undefined;
		expect(row?.status).toBe('pending');
	});
});
