// @vitest-environment node
import { readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import {
	createGuestIdentity,
	resolveAuthSecret,
	signGuestCookie,
	verifyGuestCookie
} from './guest';
import { resolveRoomActor } from './guards';
import { hashPassword, validatePassword, verifyPassword } from './password';
import {
	authenticateUser,
	createCoachAccount,
	createStudentAccount,
	resetStudentPassword
} from './provisioning';
import {
	createSession,
	invalidateSession,
	LAST_SEEN_THROTTLE_MS,
	SESSION_TTL_MS,
	validateSession
} from './sessions';
import {
	generateUniqueJoinCode,
	isValidJoinCode,
	normalizeJoinCode,
	resolveClassroomByJoinCode
} from '$lib/server/rooms/joinCode';
import { AuthServiceError } from '$lib/types/auth';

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

describe('Auth, Sessions, Provisioning, Guest & JoinCode', () => {
	it('authenticates all seeded dev accounts with blunderville-dev-123 and rejects wrong passwords', async () => {
		const { db } = createD1Shim();

		const admin = await authenticateUser(db, 'ADMIN_JUDE', 'blunderville-dev-123');
		const coach = await authenticateUser(db, 'coach_jude', 'blunderville-dev-123');
		const student = await authenticateUser(db, 'student_alex', 'blunderville-dev-123');

		expect(admin?.roles).toEqual({ isAdmin: true, isCoach: true, isStudent: false });
		expect(coach?.roles).toEqual({ isAdmin: false, isCoach: true, isStudent: true });
		expect(student?.roles).toEqual({ isAdmin: false, isCoach: false, isStudent: true });

		expect(await authenticateUser(db, 'student_alex', 'wrong-password')).toBeNull();
		expect(await authenticateUser(db, 'nonexistent', 'blunderville-dev-123')).toBeNull();
	});

	it('enforces password bounds and constant-time verification', async () => {
		expect(validatePassword('short')).not.toBeNull();
		expect(validatePassword('a'.repeat(129))).not.toBeNull();
		expect(validatePassword('valid-pass-1')).toBeNull();

		const hash = await hashPassword('knight-fork-99');
		expect(hash.startsWith('pbkdf2_sha256$100000$')).toBe(true);
		expect(await verifyPassword('knight-fork-99', hash)).toBe(true);
		expect(await verifyPassword('knight-fork-98', hash)).toBe(false);
		expect(await verifyPassword('knight-fork-99', 'invalid-hash')).toBe(false);
	});

	it('manages session creation, sliding renewal, last_seen_at throttling, expiry, and logout', async () => {
		const { db, sqlite } = createD1Shim();
		const baseTime = Date.parse('2026-12-18T00:01:00.000Z');

		const created = await createSession(db, 'user_student_alex', baseTime);
		expect(created.sessionId).not.toBe(created.rawToken);
		expect(created.sessionId).toMatch(/^[a-f0-9]{64}$/);

		// Immediate validation within 5-minute throttle should not rewrite last_seen_at
		const initialSeen = (
			sqlite.prepare('SELECT last_seen_at FROM users WHERE id = ?').get('user_student_alex') as {
				last_seen_at: string;
			}
		).last_seen_at;

		const v1 = await validateSession(db, created.rawToken, baseTime + 1000);
		expect(v1?.renewed).toBe(false);
		expect(v1?.user.lastSeenAt).toBe(initialSeen);

		// After 5+ minutes, last_seen_at updates
		const afterThrottle = baseTime + LAST_SEEN_THROTTLE_MS + 60_000;
		const v2 = await validateSession(db, created.rawToken, afterThrottle);
		expect(v2?.user.lastSeenAt).toBe(new Date(afterThrottle).toISOString());

		// Within 15 days of expiry triggers sliding renewal
		const nearExpiry = created.expiresAt - 5 * 24 * 60 * 60 * 1000;
		const v3 = await validateSession(db, created.rawToken, nearExpiry);
		expect(v3?.renewed).toBe(true);
		expect(v3?.expiresAt).toBe(nearExpiry + SESSION_TTL_MS);

		// Expired session is rejected and purged
		const pastExpiry = (v3?.expiresAt ?? nearExpiry) + 1000;
		expect(await validateSession(db, created.rawToken, pastExpiry)).toBeNull();
		const remaining = sqlite
			.prepare('SELECT COUNT(*) AS cnt FROM sessions WHERE id = ?')
			.get(created.sessionId) as { cnt: number };
		expect(remaining.cnt).toBe(0);

		// Explicit logout invalidates session
		const s2 = await createSession(db, 'user_student_alex', baseTime);
		await invalidateSession(db, s2.sessionId);
		expect(await validateSession(db, s2.rawToken, baseTime + 1000)).toBeNull();
	});

	it('enforces closed-pyramid provisioning and coach ownership for password resets', async () => {
		const { db } = createD1Shim();
		const admin = (await authenticateUser(db, 'admin_jude', 'blunderville-dev-123'))!;
		const coachA = (await authenticateUser(db, 'coach_jude', 'blunderville-dev-123'))!;
		const student = (await authenticateUser(db, 'student_alex', 'blunderville-dev-123'))!;

		// Student cannot create coach or student
		await expect(
			createCoachAccount(db, student, {
				username: 'bad_coach',
				displayName: 'Bad',
				password: 'password123'
			})
		).rejects.toMatchObject({ status: 403 });

		await expect(
			createStudentAccount(db, student, {
				username: 'bad_student',
				displayName: 'Bad',
				password: 'password123'
			})
		).rejects.toBeInstanceOf(AuthServiceError);

		// Coach cannot create coach
		await expect(
			createCoachAccount(db, coachA, {
				username: 'bad_coach_2',
				displayName: 'Bad',
				password: 'password123'
			})
		).rejects.toMatchObject({ status: 403 });

		// Admin creates Coach B
		const coachB = await createCoachAccount(db, admin, {
			username: 'coach_beta',
			displayName: 'Coach Beta',
			password: 'coach-beta-password'
		});
		expect(coachB.roles).toEqual({ isAdmin: false, isCoach: true, isStudent: false });

		// Coach A creates Student Sam and logs Sam in
		const sam = await createStudentAccount(db, coachA, {
			username: 'student_sam',
			displayName: 'Sam',
			password: 'sam-initial-password',
			parentEmail: 'sam.parent@example.com'
		});
		const samSession = await createSession(db, sam.id);

		// Coach B cannot reset Sam's password (not linked in coach_students)
		await expect(
			resetStudentPassword(db, coachB, sam.id, 'hijack-password-1')
		).rejects.toMatchObject({ status: 403 });

		// Coach A resets Sam's password, revoking Sam's active session
		await resetStudentPassword(db, coachA, sam.id, 'sam-new-password-2');
		expect(await validateSession(db, samSession.rawToken)).toBeNull();
		expect(await authenticateUser(db, 'student_sam', 'sam-new-password-2')).not.toBeNull();

		// Admin can reset any student's password
		await resetStudentPassword(db, admin, sam.id, 'sam-admin-password-3');
		expect(await authenticateUser(db, 'student_sam', 'sam-admin-password-3')).not.toBeNull();
	});

	it('signs/verifies guest cookies, rejects tampering, and resolves room actors', async () => {
		const secret = 'test-auth-secret-with-enough-length';
		const guest = createGuestIdentity('   ');
		expect(guest.guestId.startsWith('guest_')).toBe(true);
		expect(guest.displayName).toMatch(/^Guest (Pawn|Knight|Bishop|Rook|Queen) \d{2}$/);

		const signed = await signGuestCookie(guest, secret);
		const verified = await verifyGuestCookie(signed, secret);
		expect(verified).toEqual(guest);

		// Tampering with payload or signature fails verification
		const [payload, sig] = signed.split('.');
		expect(await verifyGuestCookie(`${payload}x.${sig}`, secret)).toBeNull();
		const flippedChar = sig.startsWith('A') ? 'B' : 'A';
		expect(await verifyGuestCookie(`${payload}.${flippedChar}${sig.slice(1)}`, secret)).toBeNull();
		expect(await verifyGuestCookie(signed, 'wrong-secret-000000')).toBeNull();

		// Production requires AUTH_SECRET
		expect(() => resolveAuthSecret(undefined, false)).toThrow();
		expect(resolveAuthSecret(undefined, true)).toBeTruthy();

		// Room actor resolution
		expect(resolveRoomActor({ user: null, sessionId: null, guest })).toEqual({
			kind: 'guest',
			id: guest.guestId,
			displayName: guest.displayName,
			isCoach: false,
			isAdmin: false
		});
		expect(resolveRoomActor({ user: null, sessionId: null, guest: null })).toBeNull();
	});

	it('normalizes, validates, and resolves 6-char join codes', async () => {
		const { db } = createD1Shim();

		expect(normalizeJoinCode(' cas-tle ')).toBe('CASTLE');
		expect(isValidJoinCode('CASTLE')).toBe(true);
		expect(isValidJoinCode('CAST0E')).toBe(false);
		expect(isValidJoinCode('CAST1E')).toBe(false);
		expect(isValidJoinCode('CAST')).toBe(false);

		const room = await resolveClassroomByJoinCode(db, ' cas-tle ');
		expect(room?.id).toBe('cls_sicilian_basics');
		expect(await resolveClassroomByJoinCode(db, 'BAD000')).toBeNull();

		const generated = await generateUniqueJoinCode(db);
		expect(isValidJoinCode(generated)).toBe(true);
	});
});
