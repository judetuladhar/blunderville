import { Chess } from 'chess.js';
import type { NotationStyle } from '$lib/types/db';
import type { Color, PromotionPiece } from './types';

const WHITE_FIGURINES: Record<string, string> = {
	K: '♔',
	Q: '♕',
	R: '♖',
	B: '♗',
	N: '♘'
};

const BLACK_FIGURINES: Record<string, string> = {
	K: '♚',
	Q: '♛',
	R: '♜',
	B: '♝',
	N: '♞'
};

/**
 * Formats a SAN move string in either standard letter notation (`Nf3`)
 * or Unicode figurine notation (`♘f3` / `♞f6`).
 */
export function formatSan(san: string, style: NotationStyle, color: Color = 'w'): string {
	if (style === 'letter' || !san) return san;
	const map = color === 'b' ? BLACK_FIGURINES : WHITE_FIGURINES;
	let out = san;
	const first = out[0];
	if (first && map[first]) {
		out = map[first] + out.slice(1);
	}
	return out.replace(/=([QRBN])/g, (_match, promo: string) => `=${map[promo] ?? promo}`);
}

/**
 * Converts a sequence of UCI moves from `fen` into numbered SAN (or figurine) notation.
 * Falls back cleanly to raw UCI if `fen` is custom/kingless.
 */
export function uciPvToSan(
	fen: string,
	uciMoves: string[],
	style: NotationStyle = 'letter',
	maxPlies = 8
): string {
	const sliced = uciMoves.slice(0, maxPlies);
	if (sliced.length === 0) return '';

	try {
		const chess = new Chess(fen);
		const tokens: string[] = [];

		for (let i = 0; i < sliced.length; i += 1) {
			const uci = sliced[i];
			if (uci.length < 4) break;
			const from = uci.slice(0, 2);
			const to = uci.slice(2, 4);
			const promotion = uci.length > 4 ? (uci[4] as PromotionPiece) : undefined;
			const moveNumber = chess.moveNumber();
			const turn = chess.turn();
			const played = chess.move({ from, to, promotion });
			if (!played) break;

			const formatted = formatSan(played.san, style, played.color);
			if (turn === 'w') {
				tokens.push(`${moveNumber}. ${formatted}`);
			} else if (i === 0) {
				tokens.push(`${moveNumber}... ${formatted}`);
			} else {
				tokens.push(formatted);
			}
		}

		return tokens.length > 0 ? tokens.join(' ') : sliced.join(' ');
	} catch {
		return sliced.join(' ');
	}
}

export interface SanToken {
	text: string;
	isFigurine: boolean;
}

const FIGURINE_SPLIT_RE = /([♔♕♖♗♘♚♛♜♝♞])/;
const FIGURINE_CHAR_RE = /^[♔♕♖♗♘♚♛♜♝♞]$/;

/**
 * Splits formatted SAN text into figurine piece tokens and plain coordinate text
 * so UI components can render piece figurines noticeably larger and clearer.
 */
export function splitFigurineTokens(text: string): SanToken[] {
	if (!text) return [];
	return text
		.split(FIGURINE_SPLIT_RE)
		.filter((part) => part.length > 0)
		.map((part) => ({
			text: part,
			isFigurine: FIGURINE_CHAR_RE.test(part)
		}));
}
