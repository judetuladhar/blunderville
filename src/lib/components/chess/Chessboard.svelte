<script lang="ts">
	import {
		detectForwardGlide,
		getGlideTransformStyle,
		HIGHLIGHT_FILL,
		parsePaletteDropPayload,
		pointToSquare,
		resolveArrowColor,
		toggleArrow,
		toggleHighlight
	} from '$lib/chess/boardGeometry';
	import { boardAnim } from '$lib/stores/boardAnim.svelte';
	import { FILES, findCheckedKingSquare, parseFenToBoard, RANKS } from '$lib/chess/fen';
	import { getGlyphMeta } from '$lib/chess/glyphs';
	import { getLegalDestinations } from '$lib/chess/moveTree';
	import { getPieceLabel, getPieceSvg } from '$lib/chess/pieces';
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
	import BoardOverlaySvg from './BoardOverlaySvg.svelte';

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
		if (boardAnim.mode === 'glide' && !freeEditMode && currLastMove) {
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
		if (event.button !== 0 || readOnly) return;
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
	ondragover={(e) => {
		if (freeEditMode && !readOnly) e.preventDefault();
	}}
	ondrop={handlePaletteDrop}
	oncontextmenu={(e) => e.preventDefault()}
	class="relative aspect-square w-full select-none touch-none overflow-hidden rounded-md border shadow-sm"
	style="border-color: var(--border-subtle);"
>
	<div class="grid h-full w-full grid-cols-8 grid-rows-8">
		{#each orderedRanks as rank, rIdx (rank)}
			{#each orderedFiles as file, fIdx (file)}
				{@const sq = `${file}${rank}`}
				{@const isLight = (rIdx + fIdx) % 2 === 0}
				{@const piece = boardMap[sq]}
				{@const isSelected = selectedSquare === sq}
				{@const isLastMove = lastMove?.from === sq || lastMove?.to === sq}
				{@const legal = legalBySquare.get(sq)}
				{@const hlColor = highlightMap.get(sq)}
				{@const isChecked = checkedKingSq === sq}
				<button
					type="button"
					onclick={(e) => handleKeyboardClick(e, sq)}
					aria-label={piece ? `${sq}: ${getPieceLabel(piece)}` : sq}
					class="relative flex items-center justify-center focus-visible:z-30"
					style={`background-color: ${isLight ? 'var(--board-light)' : 'var(--board-dark)'};`}
				>
					{#if isLastMove}
						<span class="pointer-events-none absolute inset-0" style="background-color: var(--board-highlight);"></span>
					{/if}
					{#if isSelected}
						<span class="pointer-events-none absolute inset-0 bg-amber-400/40"></span>
					{/if}
					{#if hlColor}
						<span class="pointer-events-none absolute inset-0" style={`background-color: ${HIGHLIGHT_FILL[hlColor]};`}></span>
					{/if}
					{#if isChecked}
						<span
							class="pointer-events-none absolute inset-0"
							style="background: radial-gradient(circle, rgba(220,38,38,0.78) 0%, rgba(220,38,38,0) 76%);"
						></span>
					{/if}

					{#if piece && !(dragFrom === sq && dragVisualActive)}
						<span class="pointer-events-none relative z-10 h-[90%] w-[90%]" style={getGlideTransformStyle(glidePiece, sq)}>
							{@html getPieceSvg(piece)}
						</span>
					{/if}

					{#if glyphBadgeMeta && lastMove?.to === sq}
						<span
							title={glyphBadgeMeta.label}
							aria-label={glyphBadgeMeta.label}
							class="pointer-events-auto absolute right-0.5 top-0.5 z-25 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[10px] font-extrabold shadow-sm"
							style={`background-color: ${glyphBadgeMeta.bgHex}; color: ${glyphBadgeMeta.textHex};`}
						>
							{glyphBadgeMeta.symbol}
						</span>
					{/if}

					{#if legal}
						{#if legal.isCapture}
							<span class="pointer-events-none absolute inset-1 z-10 rounded-full border-4 border-black/25"></span>
						{:else}
							<span class="pointer-events-none relative z-10 h-[28%] w-[28%] rounded-full bg-black/25"></span>
						{/if}
					{/if}

					{#if fIdx === 0}
						<span class="pointer-events-none absolute left-0.5 top-0.5 text-[10px] font-bold leading-none" style={`color: ${isLight ? 'var(--board-dark)' : 'var(--board-light)'};`}>{rank}</span>
					{/if}
					{#if rIdx === 7}
						<span class="pointer-events-none absolute bottom-0.5 right-0.5 text-[10px] font-bold leading-none" style={`color: ${isLight ? 'var(--board-dark)' : 'var(--board-light)'};`}>{file}</span>
					{/if}
				</button>
			{/each}
		{/each}
	</div>

	<BoardOverlaySvg {orientation} arrows={annotations.arrows} {previewArrow} {engineArrows} />

	{#if dragFrom && dragVisualActive && dragPos && boardMap[dragFrom]}
		<div
			class="pointer-events-none fixed left-0 top-0 z-50 h-14 w-14"
			style={`transform: translate3d(${dragPos.x}px, ${dragPos.y}px, 0) translate(-50%, -50%); will-change: transform; transition: none;`}
		>
			{@html getPieceSvg(boardMap[dragFrom])}
		</div>
	{/if}
</div>
