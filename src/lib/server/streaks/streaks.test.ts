// @vitest-environment node
import { readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { normalizeLichessDailyPuzzle } from '$lib/chess/dailyPuzzle';
import {
	MAX_STREAK_FREEZES,
	computeNextActivityStreak,
	computeNextPuzzleStreak,
	recordDailyActivity,
	recordDailyPuzzleSolve
} from './service';

const MIGRATION_0001 = readFileSync('migrations/0001_initial_schema.sql', 'utf8');
const MIGRATION_0002 = readFileSync('migrations/0002_collections_and_homework_v2.sql', 'utf8');
const MIGRATION_0003 = readFileSync('migrations/0003_profile_consent_and_elo.sql', 'utf8');
const MIGRATION_0004 = readFileSync('migrations/0004_guardian_and_recovery.sql', 'utf8');
const MIGRATION_0005 = readFileSync('migrations/0005_homework_completion.sql', 'utf8');
const MIGRATION_0006 = readFileSync('migrations/0006_chesstempo_profile.sql', 'utf8');
const MIGRATION_0007 = readFileSync('migrations/0007_collections_many_to_many.sql', 'utf8');
const MIGRATION_0008 = readFileSync('migrations/0008_streaks_and_daily_puzzle.sql', 'utf8');
const SEED_SQL = readFileSync('scripts/seed-local.sql', 'utf8');

function createTestDb(): D1Database {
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

	return {
		prepare(sql: string) {
			return makeStmt(sql);
		},
		async batch(statements: Array<{ run: () => Promise<unknown> }>) {
			const out = [];
			for (const stmt of statements) {
				out.push(await stmt.run());
			}
			return out;
		}
	} as unknown as D1Database;
}

describe('streaks & freezes domain logic', () => {
	it('starts at streak 1 with 1 freeze on first activity and awards +1 freeze every 7 days capped at 3', () => {
		const first = computeNextActivityStreak(
			{ currentStreak: 0, longestStreak: 0, lastActiveDate: null, streakFreezes: 1 },
			'2026-12-01'
		);
		expect(first.currentStreak).toBe(1);
		expect(first.streakFreezes).toBe(1);
		expect(first.changed).toBe(true);

		const sameDay = computeNextActivityStreak(first, '2026-12-01');
		expect(sameDay.changed).toBe(false);

		const seventhDay = computeNextActivityStreak(
			{
				currentStreak: 6,
				longestStreak: 6,
				lastActiveDate: '2026-12-06',
				streakFreezes: 1
			},
			'2026-12-07'
		);
		expect(seventhDay.currentStreak).toBe(7);
		expect(seventhDay.streakFreezes).toBe(2);

		const cappedAtThree = computeNextActivityStreak(
			{
				currentStreak: 20,
				longestStreak: 20,
				lastActiveDate: '2026-12-20',
				streakFreezes: MAX_STREAK_FREEZES
			},
			'2026-12-21'
		);
		expect(cappedAtThree.currentStreak).toBe(21);
		expect(cappedAtThree.streakFreezes).toBe(MAX_STREAK_FREEZES);
	});

	it('consumes 1 freeze on a 1-day miss (diff === 2) and resets on multi-day gaps or 0 freezes', () => {
		const savedByFreeze = computeNextActivityStreak(
			{
				currentStreak: 5,
				longestStreak: 5,
				lastActiveDate: '2026-12-10',
				streakFreezes: 2
			},
			'2026-12-12'
		);
		expect(savedByFreeze.currentStreak).toBe(6);
		expect(savedByFreeze.streakFreezes).toBe(1);

		const noFreezes = computeNextActivityStreak(
			{
				currentStreak: 5,
				longestStreak: 5,
				lastActiveDate: '2026-12-10',
				streakFreezes: 0
			},
			'2026-12-12'
		);
		expect(noFreezes.currentStreak).toBe(1);
		expect(noFreezes.longestStreak).toBe(5);

		const multiDayGap = computeNextActivityStreak(
			{
				currentStreak: 9,
				longestStreak: 9,
				lastActiveDate: '2026-12-10',
				streakFreezes: 3
			},
			'2026-12-14'
		);
		expect(multiDayGap.currentStreak).toBe(1);
		expect(multiDayGap.streakFreezes).toBe(3);
	});

	it('computes daily puzzle streaks and persists idempotent daily solves in D1', async () => {
		const p1 = computeNextPuzzleStreak(
			{ puzzleStreak: 2, longestPuzzleStreak: 4, lastPuzzleSolvedDate: '2026-12-20' },
			'2026-12-21'
		);
		expect(p1.puzzleStreak).toBe(3);
		expect(p1.longestPuzzleStreak).toBe(4);
		expect(p1.changed).toBe(true);

		const db = createTestDb();
		await recordDailyActivity(db, 'user_student_alex', '2026-12-21');
		const afterFirstSolve = await recordDailyPuzzleSolve(
			db,
			'user_student_alex',
			'puz_123',
			'2026-12-21'
		);
		expect(afterFirstSolve.puzzleStreak).toBe(1);
		expect(afterFirstSolve.solvedToday).toBe(true);

		// Second solve on the same day stays idempotent at puzzleStreak = 1
		const afterDuplicateSolve = await recordDailyPuzzleSolve(
			db,
			'user_student_alex',
			'puz_123',
			'2026-12-21'
		);
		expect(afterDuplicateSolve.puzzleStreak).toBe(1);
		expect(afterDuplicateSolve.solvedToday).toBe(true);
	});
});

describe('normalizeLichessDailyPuzzle', () => {
	it('replays game.pgn up to initialPly and extracts orientation, lastMove, and solution', () => {
		const normalized = normalizeLichessDailyPuzzle(
			{
				game: {
					pgn: '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5'
				},
				puzzle: {
					id: 'abc99',
					rating: 1450,
					themes: ['fork', 'short'],
					initialPly: 5,
					solution: ['c4f7', 'e8f7', 'f3e5']
				}
			},
			'2026-12-21'
		);

		expect(normalized).not.toBeNull();
		expect(normalized?.puzzleId).toBe('abc99');
		expect(normalized?.orientation).toBe('w');
		expect(normalized?.lastMove).toEqual({ from: 'f8', to: 'c5' });
		expect(normalized?.solution).toEqual(['c4f7', 'e8f7', 'f3e5']);
		expect(normalized?.rating).toBe(1450);
	});
});
