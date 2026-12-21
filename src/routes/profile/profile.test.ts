// @vitest-environment node
import { readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import {
	authenticateUser,
	createCoachAccount,
	resetStudentPassword
} from '$lib/server/auth/provisioning';
import { recoverPasswordWithKey } from '$lib/server/auth/recovery';
import { createSession } from '$lib/server/auth/sessions';
import {
	isValidExternalHandle,
	normalizeChesscomTelemetry,
	normalizeLichessTelemetry,
	saveValidatedLichessClientCache
} from '$lib/server/profile/ratings';
import {
	changeOwnPassword,
	disableKidMode,
	enableKidMode,
	loadPublicProfileByUsername,
	ProfileServiceError,
	regenerateOwnRecoveryKey,
	setCoachResetConsent,
	updateOwnProfile
} from '$lib/server/profile/service';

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
	sqlite.exec(MIGRATION_0006);
	sqlite.exec(MIGRATION_0007);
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

describe('Player Profiles, External Telemetry & Coach Reset Consent (Milestone 3.2)', () => {
	it('blocks SSRF/path-traversal external handles and allows valid chess handles', () => {
		expect(isValidExternalHandle('DrNykterstein')).toBe(true);
		expect(isValidExternalHandle('alex_chess-1')).toBe(true);
		expect(isValidExternalHandle('../admin')).toBe(false);
		expect(isValidExternalHandle('foo?bar=1')).toBe(false);
		expect(isValidExternalHandle('foo/bar')).toBe(false);
		expect(isValidExternalHandle('a')).toBe(false);
	});

	it('normalizes Lichess and Chess.com payloads accurately including 0-indexed months', () => {
		const lichess = normalizeLichessTelemetry(
			'DrNykterstein',
			{
				perfs: {
					blitz: { rating: 2890, games: 400 },
					rapid: { rating: 2810, games: 50 },
					classical: { rating: 1500, games: 0 }
				}
			},
			[
				{
					name: 'Blitz',
					points: [
						[2026, 0, 15, 2850],
						[2026, 11, 1, 2890]
					]
				}
			]
		);
		expect(lichess.status).toBe('ok');
		expect(lichess.ratings.map((r) => r.control)).toEqual(['rapid', 'blitz']);
		expect(lichess.ratings[1]?.best).toBe(2890);

		const chesscom = normalizeChesscomTelemetry('Hikaru', {
			chess_rapid: {
				last: { rating: 2790, date: 1700000000 },
				best: { rating: 2850, date: 1690000000 },
				record: { win: 80, loss: 10, draw: 10 }
			},
			tactics: { highest: { rating: 3300 } }
		});
		expect(chesscom.status).toBe('ok');
		expect(chesscom.ratings[0]).toMatchObject({ control: 'rapid', rating: 2790, best: 2850, games: 100 });
		expect(chesscom.ratings[1]).toMatchObject({ control: 'puzzle', rating: 3300 });
	});

	it('updates profile handles, loads public profile without private fields, and rotates password cleanly', async () => {
		const { db, sqlite } = createTestDb();
		const student = (await authenticateUser(db, 'student_alex', 'blunderville-dev-123'))!;

		const updated = await updateOwnProfile(db, student, {
			displayName: 'Alex GM',
			bio: 'Sicilian Najdorf player',
			chesscomUsername: 'alex_cc',
			lichessUsername: 'alex_li',
			selfReportedElo: '1550'
		});
		expect(updated.displayName).toBe('Alex GM');
		expect(updated.selfReportedElo).toBe(1550);

		const pub = await loadPublicProfileByUsername(db, 'student_alex');
		expect(pub).not.toBeNull();
		expect(pub?.displayName).toBe('Alex GM');
		expect((pub as unknown as Record<string, unknown>).parentEmail).toBeUndefined();

		const s1 = await createSession(db, student.id);
		const s2 = await createSession(db, student.id);

		await expect(
			changeOwnPassword(db, student.id, s1.sessionId, 'wrong-pass', 'new-pass-1234')
		).rejects.toBeInstanceOf(ProfileServiceError);

		await changeOwnPassword(db, student.id, s1.sessionId, 'blunderville-dev-123', 'new-pass-1234');

		expect(await authenticateUser(db, 'student_alex', 'blunderville-dev-123')).toBeNull();
		expect(await authenticateUser(db, 'student_alex', 'new-pass-1234')).not.toBeNull();

		// Current session s1 kept, stale session s2 revoked
		const remaining = sqlite
			.prepare(`SELECT id FROM sessions WHERE user_id = ?`)
			.all(student.id) as Array<{ id: string }>;
		expect(remaining.map((r) => r.id)).toEqual([s1.sessionId]);
		expect(s2.sessionId).not.toBe(s1.sessionId);
	});

	it('enforces allow_password_reset consent for coach password resets', async () => {
		const { db, sqlite } = createTestDb();
		const admin = (await authenticateUser(db, 'admin_jude', 'blunderville-dev-123'))!;
		const coachA = (await authenticateUser(db, 'coach_jude', 'blunderville-dev-123'))!;
		const student = (await authenticateUser(db, 'student_alex', 'blunderville-dev-123'))!;
		const coachB = await createCoachAccount(db, admin, {
			username: 'coach_second',
			displayName: 'Coach Second',
			password: 'password-1234'
		});

		// Seeded coach_jude created student_alex -> consent starts enabled (1)
		await expect(
			resetStudentPassword(db, coachA, student.id, 'coach-reset-123')
		).resolves.toBeUndefined();

		// Student revokes coachA consent -> 403 FORBIDDEN
		await setCoachResetConsent(db, student.id, coachA.id, false);
		await expect(
			resetStudentPassword(db, coachA, student.id, 'blocked-reset-123')
		).rejects.toMatchObject({ status: 403 });

		// Code-connected coachB starts with allow_password_reset = 0 -> blocked until student enables
		sqlite
			.prepare(
				`INSERT INTO coach_students (coach_id, student_id, allow_password_reset, created_at)
				 VALUES (?, ?, 0, '2026-12-19T00:00:00.000Z')`
			)
			.run(coachB.id, student.id);
		await expect(
			resetStudentPassword(db, coachB, student.id, 'blocked-reset-123')
		).rejects.toMatchObject({ status: 403 });

		await setCoachResetConsent(db, student.id, coachB.id, true);
		await expect(
			resetStudentPassword(db, coachB, student.id, 'allowed-reset-123')
		).resolves.toBeUndefined();
	});

	it('invalidates stale external ratings cache when handles change, enforces Kid Mode locks, and supports Recovery Key reset', async () => {
		const { db, sqlite } = createTestDb();
		const student = (await authenticateUser(db, 'student_alex', 'blunderville-dev-123'))!;

		// Seed stale Lichess cache row for student_maya
		sqlite
			.prepare(
				`INSERT INTO external_ratings_cache (user_id, platform, handle, current_ratings_json, history_json, fetched_at)
				 VALUES (?, 'lichess', 'old_handle', '[]', '[]', '2026-12-19T00:00:00.000Z')`
			)
			.run(student.id);

		// Changing lichessUsername clears old cache row
		await updateOwnProfile(db, student, {
			displayName: student.displayName,
			bio: student.bio ?? '',
			chesscomUsername: student.chesscomUsername ?? '',
			lichessUsername: 'new_handle_check',
			selfReportedElo: ''
		});
		const oldCache = sqlite
			.prepare(`SELECT handle FROM external_ratings_cache WHERE user_id = ? AND platform = 'lichess'`)
			.get(student.id) as { handle: string } | undefined;
		expect(oldCache?.handle).not.toBe('old_handle');

		// Generate Recovery Key & reset password with it
		const recoveryKey = await regenerateOwnRecoveryKey(db, student.id);
		expect(recoveryKey).toMatch(/^BV-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
		const sess = await createSession(db, student.id);

		await recoverPasswordWithKey(db, student.username, recoveryKey, 'recovered-pw-999');
		expect(await authenticateUser(db, student.username, 'recovered-pw-999')).not.toBeNull();
		const sessCount = sqlite
			.prepare(`SELECT COUNT(*) AS cnt FROM sessions WHERE id = ?`)
			.get(sess.sessionId) as { cnt: number };
		expect(sessCount.cnt).toBe(0);

		// Enable Kid Mode -> locks profile edits, password change, and creating-coach consent revocation
		await enableKidMode(db, student.id, 'guardian-secret-123');
		const lockedStudent = (await authenticateUser(db, student.username, 'recovered-pw-999'))!;
		expect(lockedStudent.kidModeEnabled).toBe(true);

		await expect(
			updateOwnProfile(db, lockedStudent, {
				displayName: 'Hack Name',
				bio: '',
				chesscomUsername: '',
				lichessUsername: '',
				selfReportedElo: ''
			})
		).rejects.toMatchObject({ status: 403 });

		await expect(
			changeOwnPassword(db, student.id, null, 'recovered-pw-999', 'new-pw-12345')
		).rejects.toMatchObject({ status: 403 });

		await expect(
			setCoachResetConsent(
				db,
				student.id,
				student.createdByUserId ?? 'usr_coach_jude',
				false,
				'guardian-secret-123'
			)
		).rejects.toMatchObject({ status: 403 });

		// Valid guardian password allows edit & disable
		await expect(
			updateOwnProfile(db, lockedStudent, {
				displayName: 'Maya Guardian Approved',
				bio: '',
				chesscomUsername: '',
				lichessUsername: '',
				selfReportedElo: '',
				guardianPassword: 'guardian-secret-123'
			})
		).resolves.toMatchObject({ displayName: 'Maya Guardian Approved' });

		await disableKidMode(db, student.id, 'guardian-secret-123');
		const unlocked = (await authenticateUser(db, student.username, 'recovered-pw-999'))!;
		expect(unlocked.kidModeEnabled).toBe(false);
	});

	it('computes settled Lichess and Chess.com peaks without early provisional 1500 spikes', () => {
		const lichess = normalizeLichessTelemetry(
			'settled_user',
			{
				perfs: {
					rapid: { rating: 1180, games: 25, prov: false },
					blitz: { rating: 1480, games: 4, prov: true },
					classical: { rating: 1600, games: 20, prov: false }
				}
			},
			[
				{
					name: 'Rapid',
					points: [
						[2025, 0, 1, 1500],
						[2025, 0, 2, 1420],
						[2025, 0, 3, 1310],
						[2025, 0, 4, 1220],
						[2025, 0, 5, 1140],
						[2025, 0, 6, 1150],
						[2025, 0, 7, 1210],
						[2025, 0, 8, 1180]
					]
				}
			]
		);

		// Classical is excluded; Rapid skips first 5 provisional points -> peak is 1210, NOT 1500
		expect(lichess.ratings.map((r) => r.control)).toEqual(['rapid', 'blitz']);
		expect(lichess.ratings[0]?.best).toBe(1210);
		expect(lichess.ratings[1]?.provisional).toBe(true);
		expect(lichess.ratings[1]?.best).toBeUndefined();

		const chesscom = normalizeChesscomTelemetry('settled_cc', {
			chess_rapid: { last: { rating: 1200 }, best: { rating: 1500 }, record: { win: 2, loss: 3, draw: 0 } },
			chess_blitz: { last: { rating: 1350 }, best: { rating: 1410 }, record: { win: 10, loss: 8, draw: 2 } }
		});
		expect(chesscom.ratings[0]?.provisional).toBe(true);
		expect(chesscom.ratings[0]?.best).toBeUndefined();
		expect(chesscom.ratings[1]?.provisional).toBe(false);
		expect(chesscom.ratings[1]?.best).toBe(1410);
	});

	it('saves ChessTempo handle/ratings and validates Lichess client cache bounds', async () => {
		const { db } = createTestDb();
		const student = (await authenticateUser(db, 'student_alex', 'blunderville-dev-123'))!;

		await expect(
			updateOwnProfile(db, student, {
				displayName: student.displayName,
				bio: '',
				chesscomUsername: '',
				lichessUsername: 'alex_lichess',
				chesstempoUsername: 'alex_ct',
				chesstempoRapid: '1450',
				chesstempoPuzzle: '1820',
				selfReportedElo: ''
			})
		).resolves.toMatchObject({
			chesstempoUsername: 'alex_ct',
			chesstempoRatings: { rapid: 1450, puzzle: 1820 }
		});

		const updatedUser = (await authenticateUser(db, 'student_alex', 'blunderville-dev-123'))!;

		await expect(
			saveValidatedLichessClientCache(db, updatedUser, 'wrong_handle', [
				{ control: 'rapid', rating: 1400 }
			])
		).rejects.toThrow();

		await expect(
			saveValidatedLichessClientCache(db, updatedUser, 'alex_lichess', [
				{ control: 'rapid', rating: 50 }
			])
		).rejects.toThrow();

		const saved = await saveValidatedLichessClientCache(db, updatedUser, 'alex_lichess', [
			{ control: 'rapid', rating: 1520, best: 1590, games: 40, provisional: false }
		]);
		expect(saved.ratings[0]?.rating).toBe(1520);
	});
});
