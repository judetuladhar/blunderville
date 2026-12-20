import type { Color } from './types';

export type PositionValidationResult =
	| { valid: true }
	| { valid: false; reason: string };

const PIECE_SET = new Set(['p', 'n', 'b', 'r', 'q', 'k', 'P', 'N', 'B', 'R', 'Q', 'K']);

function parseBoardMatrix(placement: string): (string | null)[][] | null {
	const ranks = placement.split('/');
	if (ranks.length !== 8) return null;

	const grid: (string | null)[][] = [];
	for (const rankStr of ranks) {
		const row: (string | null)[] = [];
		for (const ch of rankStr) {
			if (ch >= '1' && ch <= '8') {
				const empty = Number.parseInt(ch, 10);
				for (let i = 0; i < empty; i += 1) row.push(null);
			} else if (PIECE_SET.has(ch)) {
				row.push(ch);
			} else {
				return null;
			}
		}
		if (row.length !== 8) return null;
		grid.push(row);
	}
	return grid;
}

function isSquareAttackedBy(
	grid: (string | null)[][],
	targetR: number,
	targetF: number,
	attackerColor: Color
): boolean {
	const isAttacker = (p: string | null): boolean =>
		p !== null && (attackerColor === 'w' ? p === p.toUpperCase() : p === p.toLowerCase());

	// Pawns: white pawns attack upward (r - 1), black pawns attack downward (r + 1)
	const pawnChar = attackerColor === 'w' ? 'P' : 'p';
	const pawnSourceR = attackerColor === 'w' ? targetR + 1 : targetR - 1;
	if (pawnSourceR >= 0 && pawnSourceR < 8) {
		if (targetF - 1 >= 0 && grid[pawnSourceR][targetF - 1] === pawnChar) return true;
		if (targetF + 1 < 8 && grid[pawnSourceR][targetF + 1] === pawnChar) return true;
	}

	// Knights
	const knightChar = attackerColor === 'w' ? 'N' : 'n';
	const knightOffsets = [
		[-2, -1], [-2, 1], [-1, -2], [-1, 2],
		[1, -2], [1, 2], [2, -1], [2, 1]
	];
	for (const [dr, df] of knightOffsets) {
		const r = targetR + dr;
		const f = targetF + df;
		if (r >= 0 && r < 8 && f >= 0 && f < 8 && grid[r][f] === knightChar) return true;
	}

	// King
	const kingChar = attackerColor === 'w' ? 'K' : 'k';
	for (let dr = -1; dr <= 1; dr += 1) {
		for (let df = -1; df <= 1; df += 1) {
			if (dr === 0 && df === 0) continue;
			const r = targetR + dr;
			const f = targetF + df;
			if (r >= 0 && r < 8 && f >= 0 && f < 8 && grid[r][f] === kingChar) return true;
		}
	}

	// Orthogonal rays (Rook / Queen)
	const rookChar = attackerColor === 'w' ? 'R' : 'r';
	const queenChar = attackerColor === 'w' ? 'Q' : 'q';
	for (const [dr, df] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
		let r = targetR + dr;
		let f = targetF + df;
		while (r >= 0 && r < 8 && f >= 0 && f < 8) {
			const piece = grid[r][f];
			if (piece) {
				if (isAttacker(piece) && (piece === rookChar || piece === queenChar)) return true;
				break;
			}
			r += dr;
			f += df;
		}
	}

	// Diagonal rays (Bishop / Queen)
	const bishopChar = attackerColor === 'w' ? 'B' : 'b';
	for (const [dr, df] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
		let r = targetR + dr;
		let f = targetF + df;
		while (r >= 0 && r < 8 && f >= 0 && f < 8) {
			const piece = grid[r][f];
			if (piece) {
				if (isAttacker(piece) && (piece === bishopChar || piece === queenChar)) return true;
				break;
			}
			r += dr;
			f += df;
		}
	}

	return false;
}

/**
 * Validates whether a FEN position is structurally legal for engine evaluation.
 * Allows unusual Free-Edit material (e.g. 5 h-pawns or 4 light-squared bishops).
 */
export function validatePositionForEngine(fen: string): PositionValidationResult {
	const parts = fen.trim().split(/\s+/);
	if (parts.length < 2) {
		return { valid: false, reason: 'Incomplete FEN string' };
	}

	const grid = parseBoardMatrix(parts[0]);
	if (!grid) {
		return { valid: false, reason: 'Invalid board placement' };
	}

	const turn = parts[1];
	if (turn !== 'w' && turn !== 'b') {
		return { valid: false, reason: 'Invalid side to move' };
	}

	let whiteKings: Array<[number, number]> = [];
	let blackKings: Array<[number, number]> = [];

	for (let r = 0; r < 8; r += 1) {
		for (let f = 0; f < 8; f += 1) {
			const p = grid[r][f];
			if (!p) continue;
			if ((p === 'P' || p === 'p') && (r === 0 || r === 7)) {
				return { valid: false, reason: 'Pawns cannot be on Rank 1 or Rank 8' };
			}
			if (p === 'K') whiteKings.push([r, f]);
			else if (p === 'k') blackKings.push([r, f]);
		}
	}

	if (whiteKings.length !== 1 || blackKings.length !== 1) {
		return { valid: false, reason: 'Position must have exactly 1 White King and 1 Black King' };
	}

	const [wr, wf] = whiteKings[0];
	const [br, bf] = blackKings[0];
	if (Math.max(Math.abs(wr - br), Math.abs(wf - bf)) <= 1) {
		return { valid: false, reason: 'Kings cannot touch' };
	}

	// Side NOT to move cannot already be in check
	if (turn === 'w' && isSquareAttackedBy(grid, br, bf, 'w')) {
		return { valid: false, reason: 'Black king is already in check with White to move' };
	}
	if (turn === 'b' && isSquareAttackedBy(grid, wr, wf, 'b')) {
		return { valid: false, reason: 'White king is already in check with Black to move' };
	}

	return { valid: true };
}
