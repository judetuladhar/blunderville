import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { normalizeLichessDailyPuzzle } from '$lib/chess/dailyPuzzle';
import { execute, getDb, nowIso, queryFirst } from '$lib/server/db/client';
import {
	getOrInitUserStreak,
	recordDailyPuzzleSolve,
	utcDateString
} from '$lib/server/streaks/service';
import type { DailyPuzzleData } from '$lib/types/streaks';

export const GET: RequestHandler = async ({ locals, platform }) => {
	const db = getDb(platform);
	const today = utcDateString();

	const [cached, streak] = await Promise.all([
		queryFirst<{ payload_json: string }>(
			db,
			`SELECT payload_json FROM daily_puzzle_cache WHERE puzzle_date = ?`,
			[today]
		),
		locals.user ? getOrInitUserStreak(db, locals.user.id, today) : Promise.resolve(null)
	]);

	if (cached) {
		try {
			const puzzle = JSON.parse(cached.payload_json) as DailyPuzzleData;
			return json({ puzzle, solvedToday: streak?.solvedToday ?? false });
		} catch {
			// Fall through to fresh fetch
		}
	}

	try {
		const res = await fetch('https://lichess.org/api/puzzle/daily', {
			headers: {
				Accept: 'application/json',
				'User-Agent': 'BlundervilleChessClassroom/2.0'
			},
			signal: AbortSignal.timeout(4000)
		});
		if (res.ok) {
			const puzzle = normalizeLichessDailyPuzzle(await res.json(), today);
			if (puzzle) {
				await execute(
					db,
					`INSERT OR REPLACE INTO daily_puzzle_cache (puzzle_date, puzzle_id, payload_json, fetched_at)
					 VALUES (?, ?, ?, ?)`,
					[today, puzzle.puzzleId, JSON.stringify(puzzle), nowIso()]
				);
				return json({ puzzle, solvedToday: streak?.solvedToday ?? false });
			}
		}
	} catch {
		// Fall through to browser CORS fallback
	}

	return json({
		puzzle: null,
		rateLimited: true,
		solvedToday: streak?.solvedToday ?? false
	});
};

export const POST: RequestHandler = async ({ request, locals, platform }) => {
	if (!locals.user) {
		throw error(401, 'Authentication required.');
	}

	let body: { puzzleId?: string } = {};
	try {
		body = (await request.json()) as typeof body;
	} catch {
		throw error(400, 'Invalid JSON body.');
	}

	const puzzleId = typeof body.puzzleId === 'string' ? body.puzzleId.trim() : '';
	if (!puzzleId) {
		throw error(400, 'puzzleId is required.');
	}

	const streak = await recordDailyPuzzleSolve(getDb(platform), locals.user.id, puzzleId);
	return json({ ok: true, streak });
};
