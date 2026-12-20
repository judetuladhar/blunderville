<script lang="ts">
	import { ChevronFirst, ChevronLast, ChevronLeft, ChevronRight, FlipVertical2, Pencil } from '@lucide/svelte';
	import {
		clearBoardFen,
		movePieceFreeEdit,
		parseFenTurn,
		pawnsAndKingsFen,
		placePieceOnFen,
		removePieceFromFen,
		setFenCastling,
		setFenTurn,
		type CastlingRights
	} from '$lib/chess/fen';
	import { needsPromotion } from '$lib/chess/moveTree';
	import {
		STARTING_FEN,
		type BoardAnnotations,
		type Color,
		type FreeEditBrush,
		type MoveGlyph,
		type PgnHeaders,
		type Piece,
		type PromotionPiece
	} from '$lib/chess/types';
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
		activeGlyph = null,
		lastMoveUci = null,
		pgnHeaders,
		whiteClock,
		blackClock,
		showBoardBadges = true,
		freeEditMode,
		onFlip,
		onToggleFreeEdit,
		onStepStart,
		onStepBack,
		onStepForward,
		onStepEnd,
		onPlayMove,
		onAnnotationsChange,
		onFreeEditFen
	}: {
		fen: string;
		orientation: Color;
		lastMove: { from: string; to: string } | null;
		annotations: BoardAnnotations;
		activeGlyph?: MoveGlyph | null;
		lastMoveUci?: string | null;
		pgnHeaders?: PgnHeaders;
		whiteClock?: string;
		blackClock?: string;
		showBoardBadges?: boolean;
		freeEditMode: boolean;
		onFlip: () => void;
		onToggleFreeEdit: () => void;
		onStepStart: () => void;
		onStepBack: () => void;
		onStepForward: () => void;
		onStepEnd: () => void;
		onPlayMove: (from: string, to: string, promo?: PromotionPiece) => void;
		onAnnotationsChange: (next: BoardAnnotations) => void;
		onFreeEditFen: (nextFen: string, lastMoveUci?: string | null) => void;
	} = $props();

	let freeEditBrush = $state<FreeEditBrush>(null);
	let pendingPromo = $state<{ from: string; to: string; color: Color } | null>(null);
	let currentTurn = $derived(parseFenTurn(fen));

	function handleMove(from: string, to: string): void {
		if (needsPromotion(fen, from, to)) {
			pendingPromo = { from, to, color: currentTurn };
			return;
		}
		onPlayMove(from, to);
	}
</script>

<div class="relative z-20 flex min-w-0 flex-col items-center space-y-3 overflow-visible xl:items-start">
	<PlayerClockBar headers={pgnHeaders} {whiteClock} {blackClock} side="top" {orientation} />
	<div
		data-tour="board-canvas"
		class="relative w-full overflow-visible md:w-[min(var(--bv-board-size,540px),calc(100vw-48px))] xl:w-[min(var(--bv-board-size,540px),max(360px,calc(100vw-640px)))]"
	>
		<div class="relative w-full">
			<Chessboard
				{fen}
				{orientation}
				{lastMove}
				{annotations}
				{activeGlyph}
				{showBoardBadges}
				{freeEditMode}
				{freeEditBrush}
				onMove={handleMove}
				onFreeEditDrop={(f, t) => onFreeEditFen(movePieceFreeEdit(fen, f, t))}
				onFreeEditPlace={(sq: string, piece: Piece) => onFreeEditFen(placePieceOnFen(fen, sq, piece))}
				onFreeEditSquareClick={(sq) => {
					if (freeEditBrush === 'erase') onFreeEditFen(removePieceFromFen(fen, sq));
					else if (freeEditBrush) onFreeEditFen(placePieceOnFen(fen, sq, freeEditBrush));
				}}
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

		{#if freeEditMode}
			<div class="mt-2 w-full md:absolute md:left-full md:top-0 md:z-30 md:ml-2.5 md:mt-0 md:w-44">
				<FreeEditPalette
					{fen}
					brush={freeEditBrush}
					turn={currentTurn}
					{lastMoveUci}
					onSelectBrush={(b) => (freeEditBrush = b)}
					onTurnChange={(t) => onFreeEditFen(setFenTurn(fen, t), lastMoveUci)}
					onResetStart={() => onFreeEditFen(STARTING_FEN, null)}
					onPawnsAndKings={() => onFreeEditFen(pawnsAndKingsFen(currentTurn), null)}
					onClearBoard={() => onFreeEditFen(clearBoardFen(currentTurn), null)}
					onCastlingChange={(r: CastlingRights) => onFreeEditFen(setFenCastling(fen, r), lastMoveUci)}
					onLastMoveChange={onFreeEditFen}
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
		<div class="flex items-center gap-1.5">
			<button type="button" onclick={onFlip} class="bv-btn inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer" style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"><FlipVertical2 class="h-3.5 w-3.5" aria-hidden="true" /><span>Flip (F)</span></button>
			<button type="button" onclick={onToggleFreeEdit} class="bv-btn inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer" style={freeEditMode ? 'background-color: var(--accent-action); border-color: var(--accent-action); color: #FFFDF8;' : 'background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);'}><Pencil class="h-3.5 w-3.5" aria-hidden="true" /><span>Free-Edit</span></button>
		</div>
	</div>
</div>
