import { FILES, parseFenToBoard, RANKS } from './fen';
import type { ArrowColor, BoardAnnotations, Color, Piece } from './types';

export const HIGHLIGHT_FILL: Record<ArrowColor, string> = {
	green: 'rgba(46, 125, 91, 0.45)',
	red: 'rgba(200, 62, 59, 0.45)',
	blue: 'rgba(45, 108, 223, 0.45)',
	yellow: 'rgba(217, 155, 38, 0.48)'
};

export function squareToGridIndex(
	square: string,
	orientation: Color
): { col: number; row: number } {
	const fileIdx = FILES.indexOf(square[0] as (typeof FILES)[number]);
	const rankIdx = RANKS.indexOf(square[1] as (typeof RANKS)[number]);
	if (orientation === 'w') {
		return { col: fileIdx, row: rankIdx };
	}
	return { col: 7 - fileIdx, row: 7 - rankIdx };
}

export function squareToSvgCenter(
	square: string,
	orientation: Color
): { x: number; y: number } {
	const { col, row } = squareToGridIndex(square, orientation);
	return {
		x: col * 100 + 50,
		y: row * 100 + 50
	};
}

export function pointToSquare(
	clientX: number,
	clientY: number,
	rect: DOMRect,
	orientation: Color
): string | null {
	if (rect.width <= 0 || rect.height <= 0) {
		return null;
	}
	const relX = clientX - rect.left;
	const relY = clientY - rect.top;
	if (relX < 0 || relY < 0 || relX >= rect.width || relY >= rect.height) {
		return null;
	}
	const col = Math.min(7, Math.max(0, Math.floor((relX / rect.width) * 8)));
	const row = Math.min(7, Math.max(0, Math.floor((relY / rect.height) * 8)));
	const file = orientation === 'w' ? FILES[col] : FILES[7 - col];
	const rank = orientation === 'w' ? RANKS[row] : RANKS[7 - row];
	return `${file}${rank}`;
}

export function resolveArrowColor(event: {
	shiftKey: boolean;
	ctrlKey: boolean;
	metaKey: boolean;
}): ArrowColor {
	const hasCtrlOrMeta = event.ctrlKey || event.metaKey;
	if (event.shiftKey && hasCtrlOrMeta) {
		return 'yellow';
	}
	if (hasCtrlOrMeta) {
		return 'blue';
	}
	if (event.shiftKey) {
		return 'red';
	}
	return 'green';
}

export function toggleArrow(
	annotations: BoardAnnotations,
	from: string,
	to: string,
	color: ArrowColor
): BoardAnnotations {
	const exactIdx = annotations.arrows.findIndex(
		(a) => a.from === from && a.to === to && a.color === color
	);
	if (exactIdx !== -1) {
		return {
			...annotations,
			arrows: annotations.arrows.filter((_, idx) => idx !== exactIdx)
		};
	}
	const filtered = annotations.arrows.filter((a) => !(a.from === from && a.to === to));
	return {
		...annotations,
		arrows: [...filtered, { from, to, color }]
	};
}

export function toggleHighlight(
	annotations: BoardAnnotations,
	square: string,
	color: ArrowColor
): BoardAnnotations {
	const exactIdx = annotations.highlights.findIndex(
		(h) => h.square === square && h.color === color
	);
	if (exactIdx !== -1) {
		return {
			...annotations,
			highlights: annotations.highlights.filter((_, idx) => idx !== exactIdx)
		};
	}
	const filtered = annotations.highlights.filter((h) => h.square !== square);
	return {
		...annotations,
		highlights: [...filtered, { square, color }]
	};
}

export function isEditableEventTarget(target: EventTarget | null): boolean {
	if (!target || typeof target !== 'object') {
		return false;
	}
	const el = target as { tagName?: string; isContentEditable?: boolean };
	if (el.isContentEditable) {
		return true;
	}
	const tag = el.tagName?.toUpperCase();
	return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

export interface GlideDelta {
	square: string;
	dxPct: number;
	dyPct: number;
}

/**
 * Returns square-relative translation percentages only when `prevFen -> nextFen`
 * represents a genuine forward move of a piece from `lastMove.from` to `lastMove.to`.
 */
export function detectForwardGlide(
	prevFen: string | null,
	nextFen: string,
	lastMove: { from: string; to: string } | null,
	orientation: Color
): GlideDelta | null {
	if (!prevFen || !lastMove || prevFen === nextFen) return null;
	const prevBoard = parseFenToBoard(prevFen);
	const nextBoard = parseFenToBoard(nextFen);
	const prevPiece = prevBoard[lastMove.from];
	const nextPiece = nextBoard[lastMove.to];
	if (!prevPiece || !nextPiece || nextBoard[lastMove.from]) return null;
	if (prevPiece.color !== nextPiece.color) return null;

	const fromGrid = squareToGridIndex(lastMove.from, orientation);
	const toGrid = squareToGridIndex(lastMove.to, orientation);
	return {
		square: lastMove.to,
		dxPct: (fromGrid.col - toGrid.col) * 100,
		dyPct: (fromGrid.row - toGrid.row) * 100
	};
}

export function getGlideTransformStyle(
	glide: { square: string; dxPct: number; dyPct: number; active: boolean } | null,
	sq: string
): string {
	if (!glide || glide.square !== sq) return '';
	const tx = glide.active ? '0, 0, 0' : `${glide.dxPct}%, ${glide.dyPct}%, 0`;
	const tr = glide.active ? 'transform 140ms cubic-bezier(0.2, 0.8, 0.2, 1)' : 'none';
	return `transform: translate3d(${tx}); transition: ${tr}; will-change: transform;`;
}

export function parsePaletteDropPayload(raw: string | undefined): Piece | null {
	if (!raw) return null;
	try {
		const piece = JSON.parse(raw) as Piece;
		if ((piece.color === 'w' || piece.color === 'b') && piece.type) return piece;
	} catch {
		return null;
	}
	return null;
}
