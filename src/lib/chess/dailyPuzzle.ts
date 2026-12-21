import { Chess } from 'chess.js';
import type { DailyPuzzleData } from '$lib/types/streaks';

interface LichessDailyRaw {
	game?: {
		pgn?: string;
	};
	puzzle?: {
		id?: string;
		rating?: number;
		themes?: string[];
		initialPly?: number;
		solution?: string[];
	};
}

/**
 * Normalizes a Lichess `/api/puzzle/daily` JSON payload into a playable starting FEN,
 * board orientation, triggering lastMove, and UCI solution line.
 */
export function normalizeLichessDailyPuzzle(
	raw: unknown,
	puzzleDate = new Date().toISOString().slice(0, 10)
): DailyPuzzleData | null {
	const data = raw as LichessDailyRaw | null | undefined;
	const pgn = data?.game?.pgn?.trim();
	const puzzle = data?.puzzle;
	if (!pgn || !puzzle?.id || !Array.isArray(puzzle.solution) || puzzle.solution.length === 0) {
		return null;
	}

	const chess = new Chess();
	const tokens = pgn
		.replace(/\{[^}]*\}/g, ' ')
		.replace(/\([^)]*\)/g, ' ')
		.split(/\s+/)
		.filter((tok) => tok && !/^\d+\.+$/.test(tok) && !['1-0', '0-1', '1/2-1/2', '*'].includes(tok));

	const targetPly = typeof puzzle.initialPly === 'number' ? puzzle.initialPly + 1 : tokens.length;
	let lastMove: { from: string; to: string } | null = null;

	for (let i = 0; i < Math.min(targetPly, tokens.length); i += 1) {
		try {
			const played = chess.move(tokens[i]);
			if (!played) break;
			lastMove = { from: played.from, to: played.to };
		} catch {
			break;
		}
	}

	return {
		puzzleDate,
		puzzleId: String(puzzle.id),
		fen: chess.fen(),
		orientation: chess.turn(),
		lastMove,
		solution: puzzle.solution.map((s) => String(s).trim()).filter(Boolean),
		rating: typeof puzzle.rating === 'number' ? Math.round(puzzle.rating) : 1500,
		themes: Array.isArray(puzzle.themes) ? puzzle.themes.slice(0, 4).map(String) : []
	};
}
