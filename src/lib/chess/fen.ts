import { Chess } from 'chess.js';
import type { Color, Piece, PieceSymbol } from './types';

export const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
export const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'] as const;

const PIECE_CHARS = new Set(['p', 'n', 'b', 'r', 'q', 'k', 'P', 'N', 'B', 'R', 'Q', 'K']);

export function isValidSquare(square: string): boolean {
	return /^[a-h][1-8]$/.test(square);
}

/**
 * Structural 8-rank FEN validator supporting kingless and custom teaching drills
 * in free-edit mode.
 */
export function isValidBoardFen(fen: string): boolean {
	const parts = fen.trim().split(/\s+/);
	if (parts.length < 1 || !parts[0]) {
		return false;
	}

	const ranks = parts[0].split('/');
	if (ranks.length !== 8) {
		return false;
	}

	for (const rank of ranks) {
		let fileCount = 0;
		for (const ch of rank) {
			if (ch >= '1' && ch <= '8') {
				fileCount += Number(ch);
			} else if (PIECE_CHARS.has(ch)) {
				fileCount += 1;
			} else {
				return false;
			}
		}
		if (fileCount !== 8) {
			return false;
		}
	}

	if (parts.length >= 2 && parts[1] !== 'w' && parts[1] !== 'b') {
		return false;
	}

	return true;
}

export function isLegalChessJsFen(fen: string): boolean {
	try {
		new Chess(fen);
		return true;
	} catch {
		return false;
	}
}

export function parseFenTurn(fen: string): Color {
	const parts = fen.trim().split(/\s+/);
	return parts[1] === 'b' ? 'b' : 'w';
}

export function parseFenToBoard(fen: string): Record<string, Piece> {
	const board: Record<string, Piece> = {};
	const placement = fen.trim().split(/\s+/)[0] ?? '';
	const ranks = placement.split('/');
	if (ranks.length !== 8) {
		return board;
	}

	for (let r = 0; r < 8; r += 1) {
		let fileIdx = 0;
		for (const ch of ranks[r]) {
			if (ch >= '1' && ch <= '8') {
				fileIdx += Number(ch);
			} else if (PIECE_CHARS.has(ch) && fileIdx < 8) {
				const square = `${FILES[fileIdx]}${RANKS[r]}`;
				const lower = ch.toLowerCase() as PieceSymbol;
				const color: Color = ch === ch.toUpperCase() ? 'w' : 'b';
				board[square] = { color, type: lower };
				fileIdx += 1;
			}
		}
	}

	return board;
}

export function boardToPlacement(board: Record<string, Piece>): string {
	const rankStrings: string[] = [];

	for (let r = 0; r < 8; r += 1) {
		let row = '';
		let emptyCount = 0;
		for (let f = 0; f < 8; f += 1) {
			const square = `${FILES[f]}${RANKS[r]}`;
			const piece = board[square];
			if (!piece) {
				emptyCount += 1;
			} else {
				if (emptyCount > 0) {
					row += String(emptyCount);
					emptyCount = 0;
				}
				row += piece.color === 'w' ? piece.type.toUpperCase() : piece.type;
			}
		}
		if (emptyCount > 0) {
			row += String(emptyCount);
		}
		rankStrings.push(row);
	}

	return rankStrings.join('/');
}

function buildFen(placement: string, turn: Color): string {
	return `${placement} ${turn} - - 0 1`;
}

export function findCheckedKingSquare(fen: string): string | null {
	try {
		const chess = new Chess(fen);
		if (!chess.inCheck()) {
			return null;
		}
		const turn = chess.turn();
		const board = parseFenToBoard(fen);
		for (const [sq, piece] of Object.entries(board)) {
			if (piece.color === turn && piece.type === 'k') {
				return sq;
			}
		}
		return null;
	} catch {
		return null;
	}
}

export function placePieceOnFen(fen: string, square: string, piece: Piece): string {
	if (!isValidSquare(square) || !isValidBoardFen(fen)) {
		return fen;
	}
	const board = parseFenToBoard(fen);
	board[square] = piece;
	return buildFen(boardToPlacement(board), parseFenTurn(fen));
}

export function removePieceFromFen(fen: string, square: string): string {
	if (!isValidSquare(square) || !isValidBoardFen(fen)) {
		return fen;
	}
	const board = parseFenToBoard(fen);
	delete board[square];
	return buildFen(boardToPlacement(board), parseFenTurn(fen));
}

export function movePieceFreeEdit(fen: string, from: string, to: string): string {
	if (!isValidSquare(from) || !isValidSquare(to) || from === to || !isValidBoardFen(fen)) {
		return fen;
	}
	const board = parseFenToBoard(fen);
	const moving = board[from];
	if (!moving) {
		return fen;
	}
	delete board[from];
	board[to] = moving;
	return buildFen(boardToPlacement(board), parseFenTurn(fen));
}

export function clearBoardFen(turn: Color = 'w'): string {
	return `8/8/8/8/8/8/8/8 ${turn} - - 0 1`;
}

export function setFenTurn(fen: string, turn: Color): string {
	if (!isValidBoardFen(fen)) {
		return fen;
	}
	const parts = fen.trim().split(/\s+/);
	parts[1] = turn;
	while (parts.length < 6) {
		parts.push(parts.length === 2 || parts.length === 3 ? '-' : parts.length === 4 ? '0' : '1');
	}
	return parts.slice(0, 6).join(' ');
}

export interface CastlingRights {
	K: boolean;
	Q: boolean;
	k: boolean;
	q: boolean;
}

function normalizeFenParts(fen: string): string[] {
	const parts = fen.trim().split(/\s+/);
	while (parts.length < 6) {
		if (parts.length === 1) parts.push('w');
		else if (parts.length === 2 || parts.length === 3) parts.push('-');
		else if (parts.length === 4) parts.push('0');
		else parts.push('1');
	}
	return parts.slice(0, 6);
}

export function pawnsAndKingsFen(turn: Color = 'w'): string {
	return `4k3/pppppppp/8/8/8/8/PPPPPPPP/4K3 ${turn} - - 0 1`;
}

export function parseFenCastling(fen: string): CastlingRights {
	const castling = fen.trim().split(/\s+/)[2] ?? '-';
	return {
		K: castling.includes('K'),
		Q: castling.includes('Q'),
		k: castling.includes('k'),
		q: castling.includes('q')
	};
}

export function setFenCastling(fen: string, rights: CastlingRights): string {
	if (!isValidBoardFen(fen)) {
		return fen;
	}
	const parts = normalizeFenParts(fen);
	const value =
		(rights.K ? 'K' : '') +
		(rights.Q ? 'Q' : '') +
		(rights.k ? 'k' : '') +
		(rights.q ? 'q' : '');
	parts[2] = value || '-';
	return parts.join(' ');
}

export function parseFenEnPassant(fen: string): string {
	const ep = fen.trim().split(/\s+/)[3] ?? '-';
	return /^[a-h][36]$/.test(ep) ? ep : '-';
}

export function getValidEnPassantSquares(fen: string): string[] {
	const turn = parseFenTurn(fen);
	const rank = turn === 'w' ? '6' : '3';
	return FILES.map((f) => `${f}${rank}`);
}

export function setFenEnPassant(fen: string, square: string): string {
	if (!isValidBoardFen(fen)) {
		return fen;
	}
	const parts = normalizeFenParts(fen);
	const valid = getValidEnPassantSquares(fen);
	parts[3] = valid.includes(square) ? square : '-';
	return parts.join(' ');
}

export function parseLastMoveInput(raw: string): { from: string; to: string; uci: string } | null {
	const cleaned = raw.trim().toLowerCase().replace(/-/g, '');
	if (!/^[a-h][1-8][a-h][1-8]$/.test(cleaned)) {
		return null;
	}
	const from = cleaned.slice(0, 2);
	const to = cleaned.slice(2, 4);
	if (from === to) {
		return null;
	}
	return { from, to, uci: cleaned };
}

export function deriveEnPassantFromLastMove(fen: string, from: string, to: string): string {
	if (from[0] !== to[0]) {
		return '-';
	}
	const board = parseFenToBoard(fen);
	const turn = parseFenTurn(fen);
	const landed = board[to];
	if (!landed || landed.type !== 'p') {
		return '-';
	}
	if (from[1] === '2' && to[1] === '4' && landed.color === 'w' && turn === 'b') {
		return `${from[0]}3`;
	}
	if (from[1] === '7' && to[1] === '5' && landed.color === 'b' && turn === 'w') {
		return `${from[0]}6`;
	}
	return '-';
}
