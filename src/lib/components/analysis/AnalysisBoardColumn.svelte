<script lang="ts">
	import {
		ChevronFirst,
		ChevronLast,
		ChevronLeft,
		ChevronRight,
		FlipVertical2,
		Pencil,
		Save
	} from '@lucide/svelte';
	import type { EvalLine } from '$lib/chess/evalClient';
	import {
		clearBoardFen,
		movePieceFreeEdit,
		pawnsAndKingsFen,
		placePieceOnFen,
		removePieceFromFen,
		setFenCastling,
		setFenTurn,
		type CastlingRights
	} from '$lib/chess/fen';
	import { needsPromotion } from '$lib/chess/moveTree';
	import {
		EMPTY_ANNOTATIONS,
		STARTING_FEN,
		type BoardAnnotations,
		type Color,
		type EngineArrow,
		type FreeEditBrush,
		type MoveGlyph,
		type PgnHeaders,
		type Piece,
		type PromotionPiece
	} from '$lib/chess/types';
	import BoardActionsMenu from '$lib/components/analysis/BoardActionsMenu.svelte';
	import BoardResizeHandle from '$lib/components/chess/BoardResizeHandle.svelte';
	import Chessboard from '$lib/components/chess/Chessboard.svelte';
	import FreeEditPalette from '$lib/components/chess/FreeEditPalette.svelte';
	import PlayerClockBar from '$lib/components/chess/PlayerClockBar.svelte';
	import PromotionModal from '$lib/components/chess/PromotionModal.svelte';

	let {
		fen,
		orientation,
		lastMove,
		annotations,
		engineArrows,
		topEvalLine = null,
		activeGlyph = null,
		lastMoveUci = null,
		pgnHeaders,
		whiteClock,
		blackClock,
		freeEditMode,
		isStudyMode,
		studyTitle,
		isDirty,
		saving,
		saveMessage,
		onSaveStudy,
		onSaveScratchpad,
		onFlip,
		onToggleFreeEdit,
		onStepStart,
		onStepBack,
		onStepForward,
		onStepEnd,
		onPlayMove,
		onAnnotationsChange,
		onFreeEditFen,
		onResetBoard,
		onLoadPgn
	}: {
		fen: string;
		orientation: Color;
		lastMove: { from: string; to: string } | null;
		annotations: BoardAnnotations;
		engineArrows: EngineArrow[];
		topEvalLine?: EvalLine | null;
		activeGlyph?: MoveGlyph | null;
		lastMoveUci?: string | null;
		pgnHeaders?: PgnHeaders;
		whiteClock?: string;
		blackClock?: string;
		freeEditMode: boolean;
		isStudyMode: boolean;
		studyTitle: string;
		isDirty: boolean;
		saving: boolean;
		saveMessage: string;
		onSaveStudy: () => void;
		onSaveScratchpad: () => void;
		onFlip: () => void;
		onToggleFreeEdit: () => void;
		onStepStart: () => void;
		onStepBack: () => void;
		onStepForward: () => void;
		onStepEnd: () => void;
		onPlayMove: (from: string, to: string, promo?: PromotionPiece) => void;
		onAnnotationsChange: (next: BoardAnnotations) => void;
		onFreeEditFen: (nextFen: string, lastMoveUci?: string | null) => void;
		onResetBoard?: () => void;
		onLoadPgn?: (pgn: string) => void;
	} = $props();

	let freeEditBrush = $state<FreeEditBrush>(null);
	let pendingPromo = $state<{ from: string; to: string; color: Color } | null>(null);

	let currentTurn = $derived<Color>(fen.split(' ')[1] === 'b' ? 'b' : 'w');

	let evalWhitePct = $derived.by(() => {
		if (!topEvalLine) return null;
		if (typeof topEvalLine.mate === 'number') {
			return topEvalLine.mate > 0 ? 96 : 4;
		}
		if (typeof topEvalLine.cp === 'number') {
			const clamped = Math.max(-800, Math.min(800, topEvalLine.cp));
			return 50 + (clamped / 800) * 45;
		}
		return null;
	});

	function handleMove(from: string, to: string): void {
		if (needsPromotion(fen, from, to)) {
			pendingPromo = { from, to, color: currentTurn };
			return;
		}
		onPlayMove(from, to);
	}

	function handleFreeEditSquareClick(square: string): void {
		if (!freeEditBrush) return;
		if (freeEditBrush === 'erase') {
			onFreeEditFen(removePieceFromFen(fen, square));
		} else {
			onFreeEditFen(placePieceOnFen(fen, square, freeEditBrush));
		}
	}

	function handleFreeEditPlace(square: string, piece: Piece): void {
		onFreeEditFen(placePieceOnFen(fen, square, piece));
	}
</script>

<section class="relative z-20 flex min-w-0 flex-col items-center gap-3 overflow-visible">
	<div
		class="flex w-full flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 shadow-sm md:w-[min(var(--bv-board-size,540px),calc(100vw-48px))] xl:w-[min(var(--bv-board-size,540px),max(360px,calc(100vw-640px)))]"
		style="background-color: var(--bg-card); border-color: var(--border-subtle);"
	>
		<div class="flex min-w-0 items-center gap-2">
			<span class="truncate text-sm font-bold" style="color: var(--text-primary);">
				{isStudyMode ? studyTitle : 'New Analysis Board'}
			</span>
			{#if isStudyMode && isDirty}
				<span class="inline-flex items-center gap-1 text-[11px] font-semibold" style="color: var(--text-muted);">
					<span class="h-2 w-2 rounded-full" style="background-color: #d97706;"></span>
					<span>Unsaved</span>
				</span>
			{:else if saveMessage}
				<span class="inline-flex items-center gap-1 text-xs" style="color: var(--text-muted);">
					<span class="h-2 w-2 rounded-full" style="background-color: var(--accent-action);"></span>
					<span>{saveMessage}</span>
				</span>
			{/if}
		</div>

		{#if isStudyMode}
			<button
				type="button"
				disabled={saving}
				onclick={onSaveStudy}
				class="bv-btn inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold text-[#FFFDF8] cursor-pointer disabled:opacity-60"
				style="background-color: var(--accent-action);"
			>
				<Save class="h-3.5 w-3.5" aria-hidden="true" />
				<span>{saving ? 'Saving...' : 'Save PGN'}</span>
			</button>
		{:else}
			<button
				type="button"
				disabled={saving}
				onclick={onSaveScratchpad}
				class="bv-btn inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold text-[#FFFDF8] cursor-pointer disabled:opacity-60"
				style="background-color: var(--accent-brand);"
			>
				<Save class="h-3.5 w-3.5" aria-hidden="true" />
				<span>{saving ? 'Saving...' : 'Save as PGN'}</span>
			</button>
		{/if}
	</div>

	<PlayerClockBar headers={pgnHeaders} {whiteClock} {blackClock} side="top" {orientation} />

	<div
		data-tour="board-canvas"
		class="relative w-full overflow-visible md:w-[min(var(--bv-board-size,540px),calc(100vw-48px))] xl:w-[min(var(--bv-board-size,540px),max(360px,calc(100vw-640px)))]"
	>
		<div class="flex w-full items-stretch gap-2">
			{#if evalWhitePct !== null}
				<div
					aria-label="Evaluation bar"
					class="flex w-3 shrink-0 flex-col overflow-hidden rounded-md border"
					style="border-color: var(--border-subtle); background-color: #1E1B18;"
				>
					<div
						class="transition-[height] duration-200"
						style={`height: ${orientation === 'w' ? 100 - evalWhitePct : evalWhitePct}%; background-color: ${orientation === 'w' ? '#1E1B18' : '#FFFDF8'};`}
					></div>
					<div
						class="flex-1 transition-[height] duration-200"
						style={`background-color: ${orientation === 'w' ? '#FFFDF8' : '#1E1B18'};`}
					></div>
				</div>
			{/if}

			<div class="relative flex-1 min-w-0">
				<Chessboard
					{fen}
					{orientation}
					{lastMove}
					{annotations}
					{engineArrows}
					{activeGlyph}
					{freeEditMode}
					{freeEditBrush}
					onMove={handleMove}
					onFreeEditDrop={(from, to) => onFreeEditFen(movePieceFreeEdit(fen, from, to))}
					onFreeEditPlace={handleFreeEditPlace}
					onFreeEditSquareClick={handleFreeEditSquareClick}
					{onAnnotationsChange}
				/>
				<BoardResizeHandle />

				{#if pendingPromo}
					<PromotionModal
						color={pendingPromo.color}
						targetSquare={pendingPromo.to}
						{orientation}
						onSelect={(piece) => {
							const promo = pendingPromo;
							pendingPromo = null;
							if (promo) onPlayMove(promo.from, promo.to, piece);
						}}
						onCancel={() => (pendingPromo = null)}
					/>
				{/if}
			</div>
		</div>

		{#if freeEditMode}
			<div class="mt-2 w-full md:absolute md:left-full md:top-0 md:z-30 md:ml-2.5 md:mt-0 md:w-44">
				<FreeEditPalette
					{fen}
					brush={freeEditBrush}
					turn={currentTurn}
					{lastMoveUci}
					onSelectBrush={(next) => (freeEditBrush = next)}
					onTurnChange={(turn) => onFreeEditFen(setFenTurn(fen, turn), lastMoveUci)}
					onCastlingChange={(rights: CastlingRights) => onFreeEditFen(setFenCastling(fen, rights), lastMoveUci)}
					onLastMoveChange={(nextFen, nextUci) => onFreeEditFen(nextFen, nextUci)}
					onResetStart={() => onFreeEditFen(STARTING_FEN, null)}
					onPawnsAndKings={() => onFreeEditFen(pawnsAndKingsFen(currentTurn), null)}
					onClearBoard={() => onFreeEditFen(clearBoardFen(currentTurn), null)}
				/>
			</div>
		{/if}
	</div>

	<PlayerClockBar headers={pgnHeaders} {whiteClock} {blackClock} side="bottom" {orientation} />

	<div
		data-tour="board-controls"
		class="flex w-full flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 shadow-sm md:w-[min(var(--bv-board-size,540px),calc(100vw-48px))] xl:w-[min(var(--bv-board-size,540px),max(360px,calc(100vw-640px)))]"
		style="background-color: var(--bg-card); border-color: var(--border-subtle);"
	>
		<div class="flex items-center gap-1">
			<button type="button" onclick={onStepStart} aria-label="Jump to start" class="bv-btn rounded-md border p-1.5 cursor-pointer" style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"><ChevronFirst class="h-4 w-4" aria-hidden="true" /></button>
			<button type="button" onclick={onStepBack} aria-label="Previous move" class="bv-btn rounded-md border p-1.5 cursor-pointer" style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"><ChevronLeft class="h-4 w-4" aria-hidden="true" /></button>
			<button type="button" onclick={onStepForward} aria-label="Next move" class="bv-btn rounded-md border p-1.5 cursor-pointer" style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"><ChevronRight class="h-4 w-4" aria-hidden="true" /></button>
			<button type="button" onclick={onStepEnd} aria-label="Jump to end" class="bv-btn rounded-md border p-1.5 cursor-pointer" style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"><ChevronLast class="h-4 w-4" aria-hidden="true" /></button>
		</div>

		<div class="flex flex-wrap items-center gap-1.5">
			<button type="button" onclick={onFlip} class="bv-btn inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer" style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);">
				<FlipVertical2 class="h-3.5 w-3.5" aria-hidden="true" /><span>Flip (F)</span>
			</button>
			<button
				type="button"
				onclick={onToggleFreeEdit}
				class="bv-btn inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer"
				style={freeEditMode ? 'background-color: var(--accent-brand); border-color: var(--accent-brand); color: #FFFDF8;' : 'background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);'}
			>
				<Pencil class="h-3.5 w-3.5" aria-hidden="true" /><span>Free-Edit</span>
			</button>
			<BoardActionsMenu
				onResetBoard={() => (onResetBoard ? onResetBoard() : onFreeEditFen(STARTING_FEN, null))}
				{onLoadPgn}
			/>
		</div>
	</div>
</section>
