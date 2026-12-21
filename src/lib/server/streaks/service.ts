import { execute, nowIso, queryFirst } from '$lib/server/db/client';
import type { UserStreakState } from '$lib/types/streaks';

export const MAX_STREAK_FREEZES = 3;

interface UserStreakRow {
	user_id: string;
	current_streak: number;
	longest_streak: number;
	last_active_date: string | null;
	streak_freezes: number;
	puzzle_streak: number;
	longest_puzzle_streak: number;
	last_puzzle_solved_date: string | null;
	updated_at: string;
}

export function utcDateString(date = new Date()): string {
	return date.toISOString().slice(0, 10);
}

export function diffUtcDays(fromYmd: string, toYmd: string): number {
	const a = Date.parse(`${fromYmd}T00:00:00.000Z`);
	const b = Date.parse(`${toYmd}T00:00:00.000Z`);
	if (!Number.isFinite(a) || !Number.isFinite(b)) return 999;
	return Math.round((b - a) / (24 * 60 * 60 * 1000));
}

export function computeNextActivityStreak(
	current: {
		currentStreak: number;
		longestStreak: number;
		lastActiveDate: string | null;
		streakFreezes: number;
	},
	today: string
): {
	currentStreak: number;
	longestStreak: number;
	lastActiveDate: string;
	streakFreezes: number;
	changed: boolean;
} {
	if (!current.lastActiveDate) {
		return {
			currentStreak: 1,
			longestStreak: Math.max(1, current.longestStreak),
			lastActiveDate: today,
			streakFreezes: Math.max(1, current.streakFreezes),
			changed: true
		};
	}

	const diff = diffUtcDays(current.lastActiveDate, today);
	if (diff <= 0) {
		return {
			currentStreak: current.currentStreak,
			longestStreak: current.longestStreak,
			lastActiveDate: current.lastActiveDate,
			streakFreezes: current.streakFreezes,
			changed: false
		};
	}

	let nextStreak = 1;
	let nextFreezes = current.streakFreezes;

	if (diff === 1) {
		nextStreak = current.currentStreak + 1;
		if (nextStreak % 7 === 0 && nextFreezes < MAX_STREAK_FREEZES) {
			nextFreezes += 1;
		}
	} else if (diff === 2 && nextFreezes > 0) {
		nextFreezes -= 1;
		nextStreak = current.currentStreak + 1;
	}

	return {
		currentStreak: nextStreak,
		longestStreak: Math.max(current.longestStreak, nextStreak),
		lastActiveDate: today,
		streakFreezes: nextFreezes,
		changed: true
	};
}

export function computeNextPuzzleStreak(
	current: {
		puzzleStreak: number;
		longestPuzzleStreak: number;
		lastPuzzleSolvedDate: string | null;
	},
	today: string
): {
	puzzleStreak: number;
	longestPuzzleStreak: number;
	lastPuzzleSolvedDate: string;
	changed: boolean;
} {
	if (current.lastPuzzleSolvedDate === today) {
		return {
			puzzleStreak: current.puzzleStreak,
			longestPuzzleStreak: current.longestPuzzleStreak,
			lastPuzzleSolvedDate: today,
			changed: false
		};
	}

	const diff = current.lastPuzzleSolvedDate ? diffUtcDays(current.lastPuzzleSolvedDate, today) : 999;
	const nextStreak = diff === 1 ? current.puzzleStreak + 1 : 1;

	return {
		puzzleStreak: nextStreak,
		longestPuzzleStreak: Math.max(current.longestPuzzleStreak, nextStreak),
		lastPuzzleSolvedDate: today,
		changed: true
	};
}

function mapStreakRow(row: UserStreakRow, today: string): UserStreakState {
	return {
		currentStreak: row.current_streak,
		longestStreak: row.longest_streak,
		lastActiveDate: row.last_active_date,
		streakFreezes: row.streak_freezes,
		puzzleStreak: row.puzzle_streak,
		longestPuzzleStreak: row.longest_puzzle_streak,
		lastPuzzleSolvedDate: row.last_puzzle_solved_date,
		solvedToday: row.last_puzzle_solved_date === today
	};
}

export async function getOrInitUserStreak(
	db: D1Database,
	userId: string,
	today = utcDateString()
): Promise<UserStreakState> {
	const existing = await queryFirst<UserStreakRow>(
		db,
		`SELECT * FROM user_streaks WHERE user_id = ?`,
		[userId]
	);
	if (existing) {
		return mapStreakRow(existing, today);
	}

	const now = nowIso();
	await execute(
		db,
		`INSERT OR IGNORE INTO user_streaks (
			user_id, current_streak, longest_streak, last_active_date, streak_freezes,
			puzzle_streak, longest_puzzle_streak, last_puzzle_solved_date, updated_at
		) VALUES (?, 0, 0, NULL, 1, 0, 0, NULL, ?)`,
		[userId, now]
	);

	return {
		currentStreak: 0,
		longestStreak: 0,
		lastActiveDate: null,
		streakFreezes: 1,
		puzzleStreak: 0,
		longestPuzzleStreak: 0,
		lastPuzzleSolvedDate: null,
		solvedToday: false
	};
}

export async function recordDailyActivity(
	db: D1Database,
	userId: string,
	today = utcDateString()
): Promise<UserStreakState> {
	const state = await getOrInitUserStreak(db, userId, today);
	const next = computeNextActivityStreak(state, today);
	if (!next.changed) {
		return state;
	}

	await execute(
		db,
		`UPDATE user_streaks
		 SET current_streak = ?, longest_streak = ?, last_active_date = ?, streak_freezes = ?, updated_at = ?
		 WHERE user_id = ?`,
		[
			next.currentStreak,
			next.longestStreak,
			next.lastActiveDate,
			next.streakFreezes,
			nowIso(),
			userId
		]
	);

	return {
		...state,
		currentStreak: next.currentStreak,
		longestStreak: next.longestStreak,
		lastActiveDate: next.lastActiveDate,
		streakFreezes: next.streakFreezes
	};
}

export async function recordDailyPuzzleSolve(
	db: D1Database,
	userId: string,
	puzzleId: string,
	today = utcDateString()
): Promise<UserStreakState> {
	const state = await getOrInitUserStreak(db, userId, today);
	const nextPuzzle = computeNextPuzzleStreak(state, today);
	const nextActivity = computeNextActivityStreak(state, today);
	const now = nowIso();

	await execute(
		db,
		`INSERT OR IGNORE INTO daily_puzzle_solves (user_id, puzzle_date, puzzle_id, solved_at)
		 VALUES (?, ?, ?, ?)`,
		[userId, today, puzzleId.trim().slice(0, 32) || 'daily', now]
	);

	if (nextPuzzle.changed || nextActivity.changed) {
		await execute(
			db,
			`UPDATE user_streaks
			 SET current_streak = ?, longest_streak = ?, last_active_date = ?, streak_freezes = ?,
			     puzzle_streak = ?, longest_puzzle_streak = ?, last_puzzle_solved_date = ?, updated_at = ?
			 WHERE user_id = ?`,
			[
				nextActivity.currentStreak,
				nextActivity.longestStreak,
				nextActivity.lastActiveDate,
				nextActivity.streakFreezes,
				nextPuzzle.puzzleStreak,
				nextPuzzle.longestPuzzleStreak,
				nextPuzzle.lastPuzzleSolvedDate,
				now,
				userId
			]
		);
	}

	return {
		currentStreak: nextActivity.currentStreak,
		longestStreak: nextActivity.longestStreak,
		lastActiveDate: nextActivity.lastActiveDate,
		streakFreezes: nextActivity.streakFreezes,
		puzzleStreak: nextPuzzle.puzzleStreak,
		longestPuzzleStreak: nextPuzzle.longestPuzzleStreak,
		lastPuzzleSolvedDate: nextPuzzle.lastPuzzleSolvedDate,
		solvedToday: true
	};
}
