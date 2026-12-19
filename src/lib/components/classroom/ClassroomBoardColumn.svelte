<script lang="ts">
	import {
		ChevronLeft,
		ChevronRight,
		ChevronsLeft,
		ChevronsRight,
		PencilRuler,
		RotateCw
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
		STARTING_FEN,
		type BoardAnnotations,
		type Color,
		type EngineArrow,
		type FreeEditBrush,
		type MoveGlyph,
		type Piece,
		type PromotionPiece
	} from '$lib/chess/types';
	import Chessboard from '$lib/components/chess/Chessboard.svelte';
	import FreeEditPalette from '$lib/components/chess/FreeEditPalette.svelte';
	import PromotionModal from '$lib/components/chess/PromotionModal.svelte';
	import { boardAnim } from '$lib/stores/boardAnim.svelte';
	import type { ClassroomSettings, StudentMoveVisibility } from '$lib/types/db';

	let {
		fen,
		orientation,
		lastMove,
		annotations,
		engineArrows,
		topEvalLine = null,
		activeGlyph = null,
		lastMoveUci = null,
		readOnly,
		allowArrows = true,
		canFreeEdit = false,
		isCoach,
		roomEnded,
		roomSettings,
		onFlip,
		onStepStart,
		onStepBack,
		onStepForward,
		onStepEnd,
		onPlayMove,
		onAnnotationsChange,
		onFreeEditFen,
		onUpdateSettings
	}: {
		fen: string;
		orientation: Color;
		lastMove: { from: string; to: string } | null;
		annotations: BoardAnnotations;
		engineArrows: EngineArrow[];
		topEvalLine?: EvalLine | null;
		activeGlyph?: MoveGlyph | null;
		lastMoveUci?: string | null;
		readOnly: boolean;
		allowArrows?: boolean;
		canFreeEdit?: boolean;
		isCoach: boolean;
		roomEnded: boolean;
		roomSettings: ClassroomSettings;
		onFlip: () => void;
		onStepStart: () => void;
		onStepBack: () => void;
		onStepForward: () => void;
		onStepEnd: () => void;
		onPlayMove: (from: string, to: string, promotion?: PromotionPiece) => void;
		onAnnotationsChange: (next: BoardAnnotations) => void;
		onFreeEditFen: (nextFen: string, lastMoveUci?: string | null) => void;
		onUpdateSettings: (patch: Partial<ClassroomSettings>) => void;
	} = $props();

	let freeEditBrush = $state<FreeEditBrush>(null);
	let studentFreeEditOpen = $state(false);
	let pendingPromo = $state<{ from: string; to: string; color: Color } | null>(null);

	let activeFreeEdit = $derived(
		!roomEnded && ((isCoach && roomSettings.freeEditMode) || (!isCoach && canFreeEdit && studentFreeEditOpen))
	);
	let showFreeEditToggle = $derived(!roomEnded && (isCoach || canFreeEdit));
	let currentTurn = $derived<Color>(fen.split(' ')[1] === 'b' ? 'b' : 'w');

	let evalWhitePct = $derived.by(() => {
		if (!topEvalLine) return null;
		if (typeof topEvalLine.mate === 'number') return topEvalLine.mate > 0 ? 96 : 4;
		if (typeof topEvalLine.cp === 'number') {
			const clamped = Math.max(-800, Math.min(800, topEvalLine.cp));
			return 50 + (clamped / 800) * 45;
		}
		return null;
	});

	function handleMoveAttempt(from: string, to: string): void {
		if (readOnly) return;
		if (needsPromotion(fen, from, to)) {
			pendingPromo = { from, to, color: currentTurn };
			return;
		}
		onPlayMove(from, to);
	}

	function handleFreeEditSquare(sq: string): void {
		if (!activeFreeEdit || !freeEditBrush) return;
		if (freeEditBrush === 'erase') onFreeEditFen(removePieceFromFen(fen, sq));
		else onFreeEditFen(placePieceOnFen(fen, sq, freeEditBrush));
	}
</script>

<section class="flex min-w-0 flex-col items-center gap-3">
	<div class={`flex w-full flex-col items-start gap-2.5 md:flex-row ${activeFreeEdit ? 'md:w-[688px]' : 'md:w-[520px]'}`}>
		<div class={`flex w-full flex-1 items-stretch gap-2 ${activeFreeEdit ? 'md:w-[518px]' : 'md:w-[520px]'}`}>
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

			<div class="relative flex-1">
				<Chessboard
					{fen}
					{orientation}
					{lastMove}
					{annotations}
					{engineArrows}
					{activeGlyph}
					{readOnly}
					{allowArrows}
					freeEditMode={activeFreeEdit}
					{freeEditBrush}
					onMove={handleMoveAttempt}
					onFreeEditDrop={(from, to) => onFreeEditFen(movePieceFreeEdit(fen, from, to))}
					onFreeEditPlace={(sq: string, piece: Piece) => {
						if (activeFreeEdit) onFreeEditFen(placePieceOnFen(fen, sq, piece));
					}}
					onFreeEditSquareClick={handleFreeEditSquare}
					{onAnnotationsChange}
				/>

				{#if pendingPromo}
					<PromotionModal
						targetSquare={pendingPromo.to}
						color={pendingPromo.color}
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

		{#if activeFreeEdit}
			<div class="w-full md:w-40 md:shrink-0">
				<FreeEditPalette
					{fen}
					brush={freeEditBrush}
					turn={currentTurn}
					{lastMoveUci}
					onSelectBrush={(b) => (freeEditBrush = b)}
					onTurnChange={(turn: Color) => onFreeEditFen(setFenTurn(fen, turn), lastMoveUci)}
					onCastlingChange={(rights: CastlingRights) => onFreeEditFen(setFenCastling(fen, rights), lastMoveUci)}
					onLastMoveChange={(nextFen, nextUci) => onFreeEditFen(nextFen, nextUci)}
					onResetStart={() => onFreeEditFen(STARTING_FEN, null)}
					onPawnsAndKings={() => onFreeEditFen(pawnsAndKingsFen(currentTurn), null)}
					onClearBoard={() => onFreeEditFen(clearBoardFen(currentTurn), null)}
				/>
			</div>
		{/if}
	</div>

	<div
		class={`flex w-full flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 shadow-sm ${activeFreeEdit ? 'md:w-[688px]' : 'md:w-[520px]'}`}
		style="background-color: var(--bg-card); border-color: var(--border-subtle);"
	>
		<div class="flex items-center gap-1">
			<button type="button" onclick={onStepStart} aria-label="Jump to start" class="bv-btn rounded-md border p-1.5 cursor-pointer" style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"><ChevronsLeft class="h-4 w-4" aria-hidden="true" /></button>
			<button type="button" onclick={onStepBack} aria-label="Previous move" class="bv-btn rounded-md border p-1.5 cursor-pointer" style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"><ChevronLeft class="h-4 w-4" aria-hidden="true" /></button>
			<button type="button" onclick={onStepForward} aria-label="Next move" class="bv-btn rounded-md border p-1.5 cursor-pointer" style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"><ChevronRight class="h-4 w-4" aria-hidden="true" /></button>
			<button type="button" onclick={onStepEnd} aria-label="Jump to end" class="bv-btn rounded-md border p-1.5 cursor-pointer" style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"><ChevronsRight class="h-4 w-4" aria-hidden="true" /></button>
		</div>

		<div class="flex items-center gap-1.5">
			{#if showFreeEditToggle}
				<button
					type="button"
					onclick={() => {
						if (isCoach) onUpdateSettings({ freeEditMode: !roomSettings.freeEditMode });
						else studentFreeEditOpen = !studentFreeEditOpen;
					}}
					aria-pressed={activeFreeEdit}
					class="bv-btn inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer"
					style={activeFreeEdit
						? 'background-color: var(--accent-brand); border-color: var(--accent-brand); color: #FFFDF8;'
						: 'background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);'}
				>
					<PencilRuler class="h-3.5 w-3.5" aria-hidden="true" />
					<span>Free-Edit</span>
				</button>
			{/if}

			<button
				type="button"
				onclick={onFlip}
				aria-label="Flip board"
				class="bv-btn inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer"
				style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
			>
				<RotateCw class="h-3.5 w-3.5" aria-hidden="true" />
				<span>Flip</span>
			</button>
			<button
				type="button"
				onclick={() => boardAnim.toggle()}
				class="bv-btn rounded-md border px-2 py-1 text-xs font-medium cursor-pointer"
				style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-muted);"
				title="Toggle piece move animation"
			>
				{boardAnim.mode === 'glide' ? 'Glide' : 'Instant'}
			</button>
		</div>
	</div>

	{#if isCoach && !roomEnded}
		<div
			class={`flex w-full flex-wrap items-center gap-1.5 rounded-lg border px-3 py-2 text-[11px] ${activeFreeEdit ? 'md:w-[688px]' : 'md:w-[520px]'}`}
			style="background-color: var(--bg-card); border-color: var(--border-subtle);"
		>
			<span class="mr-1 font-bold uppercase tracking-wide" style="color: var(--text-muted);">
				Student Access:
			</span>
			{#each [
				['allowStudentMoves', 'Movement'],
				['allowStudentFreeEdit', 'Free Movement'],
				['allowStudentNotations', 'Annotation'],
				['allowEngineEval', 'Engine'],
				['allowOpeningsDb', 'Database']
			] as [key, label] (key)}
				{@const enabled = roomSettings[key as keyof ClassroomSettings] as boolean}
				<button
					type="button"
					onclick={() => onUpdateSettings({ [key]: !enabled })}
					class="rounded-md border px-2 py-0.5 font-medium cursor-pointer"
					style={enabled
						? 'background-color: var(--accent-action); border-color: var(--accent-action); color: #FFFDF8;'
						: 'background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-muted);'}
				>
					{label}
				</button>
			{/each}

			<label class="ml-auto flex items-center gap-1" style="color: var(--text-muted);">
				<span>Notation:</span>
				<select
					value={roomSettings.studentMoveVisibility}
					onchange={(e) =>
						onUpdateSettings({
							studentMoveVisibility: e.currentTarget.value as StudentMoveVisibility
						})}
					class="rounded-md border px-1.5 py-0.5 text-[11px]"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
				>
					<option value="played_only">Played Only</option>
					<option value="full">Full</option>
					<option value="hidden">Hidden</option>
				</select>
			</label>
		</div>
	{/if}
</section>
