<script lang="ts">
	import { Crown, Eraser, RotateCcw, Trash, Undo2, X } from '@lucide/svelte';
	import {
		deriveEnPassantFromLastMove,
		parseFenCastling,
		parseFenEnPassant,
		parseLastMoveInput,
		setFenEnPassant,
		type CastlingRights
	} from '$lib/chess/fen';
	import { getPieceLabel, getPieceSvg } from '$lib/chess/pieces';
	import type { Color, FreeEditBrush, Piece, PieceSymbol } from '$lib/chess/types';
	import { preferences } from '$lib/stores/preferences.svelte';

	let {
		fen,
		brush,
		turn,
		lastMoveUci = null,
		onSelectBrush,
		onTurnChange,
		onResetStart,
		onPawnsAndKings,
		onClearBoard,
		onCastlingChange,
		onLastMoveChange
	}: {
		fen: string;
		brush: FreeEditBrush;
		turn: Color;
		lastMoveUci?: string | null;
		onSelectBrush: (next: FreeEditBrush) => void;
		onTurnChange: (nextTurn: Color) => void;
		onResetStart: () => void;
		onPawnsAndKings: () => void;
		onClearBoard: () => void;
		onCastlingChange: (rights: CastlingRights) => void;
		onLastMoveChange: (nextFen: string, lastMoveUci: string | null) => void;
	} = $props();

	const SYMBOLS: PieceSymbol[] = ['k', 'q', 'r', 'b', 'n', 'p'];

	let castling = $derived(parseFenCastling(fen));
	let enPassant = $derived(parseFenEnPassant(fen));
	let lastMoveDraft = $state('');
	let lastMoveError = $state('');
	let prePkFen = $state<string | null>(null);
	let prePkLastMove = $state<string | null>(null);

	$effect(() => {
		lastMoveDraft = lastMoveUci ?? '';
		lastMoveError = '';
	});

	function isSelected(color: Color, type: PieceSymbol): boolean {
		return brush !== null && brush !== 'erase' && brush.color === color && brush.type === type;
	}

	function handleDragStart(event: DragEvent, piece: Piece): void {
		if (!event.dataTransfer) return;
		event.dataTransfer.setData('application/x-bv-piece', JSON.stringify(piece));
		event.dataTransfer.effectAllowed = 'copy';

		const ghost = document.createElement('div');
		ghost.style.position = 'fixed';
		ghost.style.left = '-9999px';
		ghost.style.top = '-9999px';
		ghost.style.width = '52px';
		ghost.style.height = '52px';
		ghost.style.background = 'transparent';
		ghost.style.pointerEvents = 'none';
		ghost.innerHTML = getPieceSvg(piece, preferences.pieceSet);
		document.body.appendChild(ghost);
		event.dataTransfer.setDragImage(ghost, 26, 26);
		setTimeout(() => ghost.remove(), 0);

		onSelectBrush(piece);
	}

	function toggleCastling(key: keyof CastlingRights): void {
		onCastlingChange({ ...castling, [key]: !castling[key] });
	}

	function applyLastMoveDraft(): void {
		const trimmed = lastMoveDraft.trim();
		if (!trimmed) {
			lastMoveError = '';
			onLastMoveChange(setFenEnPassant(fen, '-'), null);
			return;
		}
		const parsed = parseLastMoveInput(trimmed);
		if (!parsed) {
			lastMoveError = 'Use e2e4';
			return;
		}
		lastMoveError = '';
		const ep = deriveEnPassantFromLastMove(fen, parsed.from, parsed.to);
		onLastMoveChange(setFenEnPassant(fen, ep), parsed.uci);
	}
</script>

<div
	class="w-full rounded-lg border p-2.5 space-y-2 shadow-lg md:w-44"
	style="background-color: var(--bg-card); border-color: var(--border-subtle);"
>
	<div class="flex items-center justify-between gap-1">
		<span class="text-[10px] font-bold uppercase tracking-wide" style="color: var(--text-muted);">
			Board Edit
		</span>
		<div class="flex items-center gap-0.5 text-[10px]">
			<button
				type="button"
				onclick={() => onTurnChange('w')}
				aria-label="White to move"
				class="rounded-md border px-1.5 py-0.5 font-semibold cursor-pointer"
				style={turn === 'w'
					? 'background-color: var(--accent-action); border-color: var(--accent-action); color: #FFFDF8;'
					: 'background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);'}
			>
				W
			</button>
			<button
				type="button"
				onclick={() => onTurnChange('b')}
				aria-label="Black to move"
				class="rounded-md border px-1.5 py-0.5 font-semibold cursor-pointer"
				style={turn === 'b'
					? 'background-color: var(--accent-action); border-color: var(--accent-action); color: #FFFDF8;'
					: 'background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);'}
			>
				B
			</button>
		</div>
	</div>

	<div class="grid grid-cols-6 gap-1 md:grid-cols-2 md:justify-items-center">
		{#each SYMBOLS as type (type)}
			{#each ['w', 'b'] as color (color)}
				{@const piece = { color: color as Color, type }}
				<button
					type="button"
					draggable="true"
					ondragstart={(e) => handleDragStart(e, piece)}
					onclick={() => onSelectBrush(isSelected(piece.color, type) ? null : piece)}
					aria-label={getPieceLabel(piece)}
					title={`Drag or click: ${getPieceLabel(piece)}`}
					class="bv-btn h-8 w-8 rounded-md border p-0.5 cursor-grab active:cursor-grabbing"
					style={isSelected(piece.color, type)
						? 'background-color: var(--accent-action); border-color: var(--accent-action);'
						: 'background-color: var(--bg-canvas); border-color: var(--border-subtle);'}
				>
					{@html getPieceSvg(piece, preferences.pieceSet)}
				</button>
			{/each}
		{/each}
	</div>

	<div class="grid grid-cols-4 gap-1 md:grid-cols-2">
		<button type="button" onclick={() => onSelectBrush(brush === 'erase' ? null : 'erase')} class="bv-btn inline-flex items-center justify-center gap-1 rounded-md border px-1.5 py-1 text-[10px] font-medium cursor-pointer" style={brush === 'erase' ? 'background-color: var(--accent-brand); border-color: var(--accent-brand); color: #FFFDF8;' : 'background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);'}>
			<Eraser class="h-3 w-3" aria-hidden="true" /><span>Erase</span>
		</button>
		<button type="button" onclick={() => { prePkFen = null; onResetStart(); }} class="bv-btn inline-flex items-center justify-center gap-1 rounded-md border px-1.5 py-1 text-[10px] font-medium cursor-pointer" style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);">
			<RotateCcw class="h-3 w-3" aria-hidden="true" /><span>Start</span>
		</button>
		{#if prePkFen !== null}
			<button
				type="button"
				onclick={() => {
					const restoreFen = prePkFen;
					const restoreMove = prePkLastMove;
					prePkFen = null;
					prePkLastMove = null;
					if (restoreFen) onLastMoveChange(restoreFen, restoreMove);
				}}
				class="bv-btn inline-flex items-center justify-center gap-1 rounded-md border px-1.5 py-1 text-[10px] font-semibold cursor-pointer"
				style="background-color: var(--accent-action); border-color: var(--accent-action); color: #FFFDF8;"
			>
				<Undo2 class="h-3 w-3" aria-hidden="true" /><span>Restore</span>
			</button>
		{:else}
			<button
				type="button"
				onclick={() => {
					prePkFen = fen;
					prePkLastMove = lastMoveUci;
					onPawnsAndKings();
				}}
				class="bv-btn inline-flex items-center justify-center gap-1 rounded-md border px-1.5 py-1 text-[10px] font-medium cursor-pointer"
				style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
			>
				<Crown class="h-3 w-3" aria-hidden="true" /><span>P+K</span>
			</button>
		{/if}
		<button type="button" onclick={() => { prePkFen = null; onClearBoard(); }} class="bv-btn inline-flex items-center justify-center gap-1 rounded-md border px-1.5 py-1 text-[10px] font-medium cursor-pointer" style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);">
			<Trash class="h-3 w-3" aria-hidden="true" /><span>Clear</span>
		</button>
	</div>

	<div class="border-t pt-1.5 space-y-1.5 text-[10px]" style="border-color: var(--border-subtle);">
		<div class="space-y-1">
			<div class="flex items-center gap-1.5">
				<span class="w-9 font-semibold" style="color: var(--text-muted);">White:</span>
				{#each [['K', 'O-O'], ['Q', 'O-O-O']] as [key, label] (key)}
					{@const k = key as keyof CastlingRights}
					<label class="inline-flex items-center gap-0.5 cursor-pointer font-mono" style="color: var(--text-primary);">
						<input type="checkbox" checked={castling[k]} onchange={() => toggleCastling(k)} class="h-3 w-3" />
						<span>{label}</span>
					</label>
				{/each}
			</div>
			<div class="flex items-center gap-1.5">
				<span class="w-9 font-semibold" style="color: var(--text-muted);">Black:</span>
				{#each [['k', 'O-O'], ['q', 'O-O-O']] as [key, label] (key)}
					{@const k = key as keyof CastlingRights}
					<label class="inline-flex items-center gap-0.5 cursor-pointer font-mono" style="color: var(--text-primary);">
						<input type="checkbox" checked={castling[k]} onchange={() => toggleCastling(k)} class="h-3 w-3" />
						<span>{label}</span>
					</label>
				{/each}
			</div>
		</div>

		<div class="space-y-0.5">
			<div class="flex items-center justify-between gap-1">
				<span class="font-medium" style="color: var(--text-muted);">Last Move</span>
				{#if enPassant !== '-'}
					<span class="font-mono font-semibold" style="color: var(--accent-action);">EP: {enPassant}</span>
				{/if}
			</div>
			<div class="flex items-center gap-1">
				<input
					type="text"
					bind:value={lastMoveDraft}
					maxlength="5"
					placeholder="e2e4"
					aria-label="Last move coordinates"
					oninput={() => {
						const cleaned = lastMoveDraft.trim().toLowerCase().replace(/-/g, '');
						if (cleaned.length === 4 || cleaned.length === 0) applyLastMoveDraft();
					}}
					onblur={applyLastMoveDraft}
					onkeydown={(e) => {
						if (e.key === 'Enter') {
							e.preventDefault();
							applyLastMoveDraft();
						}
					}}
					class="min-w-0 flex-1 rounded-md border px-1.5 py-0.5 font-mono text-[11px]"
					style="background-color: var(--bg-canvas); border-color: var(--border-subtle); color: var(--text-primary);"
				/>
				{#if lastMoveDraft}
					<button
						type="button"
						aria-label="Clear last move"
						onclick={() => {
							lastMoveDraft = '';
							lastMoveError = '';
							onLastMoveChange(setFenEnPassant(fen, '-'), null);
						}}
						class="rounded-md border p-1 cursor-pointer"
						style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-muted);"
					>
						<X class="h-3 w-3" aria-hidden="true" />
					</button>
				{/if}
			</div>
			{#if lastMoveError}
				<p class="text-[10px]" style="color: #b91c1c;">{lastMoveError}</p>
			{/if}
		</div>
	</div>
</div>