<script lang="ts">
	import {
		detectForwardGlide,
		parsePaletteDropPayload,
		pointToSquare,
		resolveArrowColor,
		toggleArrow,
		toggleHighlight
	} from '$lib/chess/boardGeometry';
	import { FILES, findCheckedKingSquare, parseFenToBoard, RANKS } from '$lib/chess/fen';
	import { getGlyphMeta } from '$lib/chess/glyphs';
	import { getLegalDestinations } from '$lib/chess/moveTree';
	import { getPieceSvg } from '$lib/chess/pieces';
	import { classifyMoveSound, playMoveSound } from '$lib/chess/soundEffects';
	import {
		EMPTY_ANNOTATIONS,
		type ArrowColor,
		type BoardAnnotations,
		type BoardArrow,
		type Color,
		type EngineArrow,
		type FreeEditBrush,
		type MoveGlyph,
		type Piece
	} from '$lib/chess/types';
	import { preferences } from '$lib/stores/preferences.svelte';
	import BoardOverlaySvg from './BoardOverlaySvg.svelte';
	import BoardSquare from './BoardSquare.svelte';

	let {
		fen,
		orientation = 'w',
		lastMove = null,
		annotations = EMPTY_ANNOTATIONS,
		engineArrows = [],
		activeGlyph = null,
		showBoardBadges = true,
		readOnly = false,
		allowArrows = true,
		freeEditMode = false,
		freeEditBrush = null,
		onMove,
		onFreeEditDrop,
		onFreeEditPlace,
		onFreeEditSquareClick,
		onAnnotationsChange
	}: {
		fen: string;
		orientation?: Color;
		lastMove?: { from: string; to: string } | null;
		annotations?: BoardAnnotations;
		engineArrows?: EngineArrow[];
		activeGlyph?: MoveGlyph | null;
		showBoardBadges?: boolean;
		readOnly?: boolean;
		allowArrows?: boolean;
		freeEditMode?: boolean;
		freeEditBrush?: FreeEditBrush;
		onMove?: (from: string, to: string) => void;
		onFreeEditDrop?: (from: string, to: string) => void;
		onFreeEditPlace?: (square: string, piece: Piece) => void;
		onFreeEditSquareClick?: (square: string) => void;
		onAnnotationsChange?: (next: BoardAnnotations) => void;
	} = $props();

	const DRAG_THRESHOLD_PX = 4;

	let boardEl = $state<HTMLDivElement | null>(null);
	let selectedSquare = $state<string | null>(null);
	let dragFrom = $state<string | null>(null);
	let dragStartPos = $state<{ x: number; y: number } | null>(null);
	let dragPos = $state<{ x: number; y: number } | null>(null);
	let dragMoved = $state(false);
	let dragVisualActive = $state(false);
	let wasSelectedOnDown = $state(false);
	let arrowStart = $state<string | null>(null);
	let arrowHover = $state<string | null>(null);
	let arrowColor = $state<ArrowColor>('green');
	let glidePiece = $state<{ square: string; dxPct: number; dyPct: number; active: boolean } | null>(null);
	let prevFen: string | null = null;
	let skipNextGlideKey: string | null = null;
	let glideTimer: ReturnType<typeof setTimeout> | null = null;

	let boardMap = $derived(parseFenToBoard(fen));
	let checkedKingSq = $derived(freeEditMode ? null : findCheckedKingSquare(fen));
	let legalDests = $derived(
		!readOnly && !freeEditMode && selectedSquare ? getLegalDestinations(fen, selectedSquare) : []
	);
	let legalBySquare = $derived(new Map(legalDests.map((d) => [d.to, d])));
	let highlightMap = $derived(new Map(annotations.highlights.map((h) => [h.square, h.color])));
	let glyphBadgeMeta = $derived(showBoardBadges && activeGlyph ? getGlyphMeta(activeGlyph) : null);

	let orderedFiles = $derived(orientation === 'w' ? FILES : [...FILES].reverse());
	let orderedRanks = $derived(orientation === 'w' ? RANKS : [...RANKS].reverse());

	let previewArrow = $derived<BoardArrow | null>(
		arrowStart && arrowHover && arrowStart !== arrowHover
			? { from: arrowStart, to: arrowHover, color: arrowColor }
			: null
	);

	$effect(() => {
		const currFen = fen;
		const currLastMove = lastMove;
		selectedSquare = null;
		arrowStart = null;
		arrowHover = null;
		if (prevFen !== null && prevFen !== currFen && !freeEditMode && currLastMove && preferences.soundEnabled) {
			const soundKind = classifyMoveSound(prevFen, currFen, currLastMove);
			if (soundKind) playMoveSound(soundKind);
		}
		if (preferences.moveAnimation === 'glide' && !freeEditMode && currLastMove) {
			const moveKey = `${currLastMove.from}${currLastMove.to}`;
			if (skipNextGlideKey === moveKey) {
				skipNextGlideKey = null;
			} else {
				const delta = detectForwardGlide(prevFen, currFen, currLastMove, orientation);
				if (delta) {
					if (glideTimer) clearTimeout(glideTimer);
					glidePiece = { ...delta, active: false };
					requestAnimationFrame(() => {
						if (glidePiece?.square === delta.square) glidePiece = { ...glidePiece, active: true };
					});
					glideTimer = setTimeout(() => (glidePiece = null), 150);
				}
			}
		} else {
			skipNextGlideKey = null;
		}
		prevFen = currFen;
	});

	function getSquareFromPoint(clientX: number, clientY: number): string | null {
		return boardEl ? pointToSquare(clientX, clientY, boardEl.getBoundingClientRect(), orientation) : null;
	}

	function handlePointerDown(event: PointerEvent): void {
		const sq = getSquareFromPoint(event.clientX, event.clientY);
		if (!sq) return;
		if (event.button === 2) {
			if (!allowArrows) return;
			event.preventDefault();
			arrowStart = sq;
			arrowHover = sq;
			arrowColor = resolveArrowColor(event);
			boardEl?.setPointerCapture(event.pointerId);
			return;
		}
		if (event.button !== 0) return;

		if (readOnly) {
			if (allowArrows && (annotations.arrows.length > 0 || annotations.highlights.length > 0)) {
				onAnnotationsChange?.(EMPTY_ANNOTATIONS);
			}
			return;
		}

		if (freeEditMode && freeEditBrush) {
			onFreeEditSquareClick?.(sq);
			return;
		}
		if (!freeEditMode && selectedSquare && legalBySquare.has(sq)) {
			const from = selectedSquare;
			selectedSquare = null;
			onMove?.(from, sq);
			return;
		}
		if (boardMap[sq]) {
			wasSelectedOnDown = selectedSquare === sq;
			selectedSquare = sq;
			dragFrom = sq;
			dragStartPos = { x: event.clientX, y: event.clientY };
			dragPos = { x: event.clientX, y: event.clientY };
			dragMoved = false;
			dragVisualActive = false;
			boardEl?.setPointerCapture(event.pointerId);
		} else {
			selectedSquare = null;
			if (allowArrows && (annotations.arrows.length > 0 || annotations.highlights.length > 0)) {
				onAnnotationsChange?.(EMPTY_ANNOTATIONS);
			}
		}
	}

	function handlePointerMove(event: PointerEvent): void {
		if (arrowStart) {
			arrowHover = getSquareFromPoint(event.clientX, event.clientY);
			return;
		}
		if (!dragFrom || !dragStartPos) return;
		dragPos = { x: event.clientX, y: event.clientY };
		dragVisualActive = true;
		if (!dragMoved && Math.hypot(event.clientX - dragStartPos.x, event.clientY - dragStartPos.y) >= DRAG_THRESHOLD_PX) {
			dragMoved = true;
		}
	}

	function handlePointerUp(event: PointerEvent): void {
		if (boardEl?.hasPointerCapture(event.pointerId)) boardEl.releasePointerCapture(event.pointerId);
		if (arrowStart) {
			const endSq = getSquareFromPoint(event.clientX, event.clientY) ?? arrowStart;
			const next = endSq === arrowStart
				? toggleHighlight(annotations, arrowStart, arrowColor)
				: toggleArrow(annotations, arrowStart, endSq, arrowColor);
			arrowStart = null;
			arrowHover = null;
			onAnnotationsChange?.(next);
			return;
		}
		if (!dragFrom) return;
		const fromSq = dragFrom;
		const dropSq = getSquareFromPoint(event.clientX, event.clientY);
		const wasDrag = dragMoved || (dropSq !== null && dropSq !== fromSq);
		const reClickedSame = !wasDrag && wasSelectedOnDown && dropSq === fromSq;
		dragFrom = null;
		dragStartPos = null;
		dragPos = null;
		dragMoved = false;
		dragVisualActive = false;
		wasSelectedOnDown = false;

		if (reClickedSame) {
			selectedSquare = null;
			return;
		}
		if (!wasDrag || !dropSq || dropSq === fromSq) return;
		if (freeEditMode) {
			onFreeEditDrop?.(fromSq, dropSq);
			return;
		}
		if (getLegalDestinations(fen, fromSq).some((d) => d.to === dropSq)) {
			selectedSquare = null;
			skipNextGlideKey = `${fromSq}${dropSq}`;
			onMove?.(fromSq, dropSq);
		}
	}

	function handleKeyboardClick(event: MouseEvent, sq: string): void {
		if (event.detail !== 0 || readOnly) return;
		if (freeEditMode) {
			onFreeEditSquareClick?.(sq);
			return;
		}
		if (selectedSquare && legalBySquare.has(sq)) {
			const from = selectedSquare;
			selectedSquare = null;
			onMove?.(from, sq);
			return;
		}
		selectedSquare = boardMap[sq] && selectedSquare !== sq ? sq : null;
	}

	function handlePaletteDrop(event: DragEvent): void {
		if (!freeEditMode || readOnly) return;
		const piece = parsePaletteDropPayload(event.dataTransfer?.getData('application/x-bv-piece'));
		if (!piece) return;
		event.preventDefault();
		const sq = getSquareFromPoint(event.clientX, event.clientY);
		if (sq) onFreeEditPlace?.(sq, piece);
	}
</script>

<div
	bind:this={boardEl}
	role="application"
	aria-label="Chessboard"
	onpointerdown={handlePointerDown}
	onpointermove={handlePointerMove}
	onpointerup={handlePointerUp}
	onpointercancel={handlePointerUp}
	ondragover={(e) => { if (freeEditMode && !readOnly) e.preventDefault(); }}
	ondrop={handlePaletteDrop}
	oncontextmenu={(e) => e.preventDefault()}
	class="relative aspect-square w-full select-none touch-none overflow-hidden rounded-md border shadow-sm"
	style="border-color: var(--border-subtle);"
>
	<div class="relative grid h-full w-full grid-cols-8 grid-rows-8">
		{#each orderedRanks as rank, rIdx (rank)}
			{#each orderedFiles as file, fIdx (file)}
				{@const sq = `${file}${rank}`}
				<BoardSquare
					{sq}
					{rank}
					{file}
					{rIdx}
					{fIdx}
					isLight={(rIdx + fIdx) % 2 === 0}
					piece={boardMap[sq]}
					isSelected={selectedSquare === sq}
					isLastMove={lastMove?.from === sq || lastMove?.to === sq}
					legal={legalBySquare.get(sq)}
					hlColor={highlightMap.get(sq)}
					isChecked={checkedKingSq === sq}
					hideForDrag={dragFrom === sq && dragVisualActive}
					{glidePiece}
					{glyphBadgeMeta}
					isGlyphTarget={lastMove?.to === sq}
					onKeyboardClick={handleKeyboardClick}
				/>
			{/each}
		{/each}
		<div aria-hidden="true" class="bv-board-texture pointer-events-none absolute inset-0 z-[5]"></div>
	</div>

	<BoardOverlaySvg {orientation} arrows={annotations.arrows} {previewArrow} {engineArrows} />

	{#if dragFrom && dragVisualActive && dragPos && boardMap[dragFrom]}
		<div
			class="pointer-events-none fixed left-0 top-0 z-50 h-14 w-14"
			style={`transform: translate3d(${dragPos.x}px, ${dragPos.y}px, 0) translate(-50%, -50%); will-change: transform; transition: none;`}
		>
			{@html getPieceSvg(boardMap[dragFrom], preferences.pieceSet)}
		</div>
	{/if}
</div>
