import { FILES, RANKS } from './fen';
import type { ArrowColor, BoardAnnotations, Color } from './types';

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
