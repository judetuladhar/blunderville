<script lang="ts">
	import { Crown, Eraser, RotateCcw, Trash } from '@lucide/svelte';
	import {
		getValidEnPassantSquares,
		parseFenCastling,
		parseFenEnPassant,
		type CastlingRights
	} from '$lib/chess/fen';
	import { getPieceLabel, getPieceSvg } from '$lib/chess/pieces';
	import type { Color, FreeEditBrush, Piece, PieceSymbol } from '$lib/chess/types';

	let {
		fen,
		brush,
		turn,
		layout = 'horizontal',
		onSelectBrush,
		onTurnChange,
		onResetStart,
		onPawnsAndKings,
		onClearBoard,
		onCastlingChange,
		onEnPassantChange
	}: {
		fen: string;
		brush: FreeEditBrush;
		turn: Color;
		layout?: 'horizontal' | 'vertical';
		onSelectBrush: (next: FreeEditBrush) => void;
		onTurnChange: (nextTurn: Color) => void;
		onResetStart: () => void;
		onPawnsAndKings: () => void;
		onClearBoard: () => void;
		onCastlingChange: (rights: CastlingRights) => void;
		onEnPassantChange: (epSquare: string) => void;
	} = $props();

	const SYMBOLS: PieceSymbol[] = ['k', 'q', 'r', 'b', 'n', 'p'];

	let castling = $derived(parseFenCastling(fen));
	let enPassant = $derived(parseFenEnPassant(fen));
	let epOptions = $derived(getValidEnPassantSquares(fen));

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
		ghost.style.width = '56px';
		ghost.style.height = '56px';
		ghost.style.background = 'transparent';
		ghost.style.pointerEvents = 'none';
		ghost.innerHTML = getPieceSvg(piece);
		document.body.appendChild(ghost);
		event.dataTransfer.setDragImage(ghost, 28, 28);
		setTimeout(() => ghost.remove(), 0);

		onSelectBrush(piece);
	}

	function toggleCastling(key: keyof CastlingRights): void {
		onCastlingChange({ ...castling, [key]: !castling[key] });
	}
</script>

<div
	class="rounded-lg border p-3.5 space-y-3"
	style="background-color: var(--bg-card); border-color: var(--border-subtle);"
>
	<div class="flex flex-wrap items-center justify-between gap-2">
		<span class="text-xs font-semibold uppercase tracking-wide" style="color: var(--text-muted);">
			Free-Edit Palette (Drag or Click)
		</span>

		<div class="flex items-center gap-1 text-xs">
			<button
				type="button"
				onclick={() => onTurnChange('w')}
				class="bv-btn rounded-md border px-2 py-1 font-medium cursor-pointer"
				style={turn === 'w'
					? 'background-color: var(--accent-action); border-color: var(--accent-action); color: #FFFDF8;'
					: 'background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);'}
			>
				White to move
			</button>
			<button
				type="button"
				onclick={() => onTurnChange('b')}
				class="bv-btn rounded-md border px-2 py-1 font-medium cursor-pointer"
				style={turn === 'b'
					? 'background-color: var(--accent-action); border-color: var(--accent-action); color: #FFFDF8;'
					: 'background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);'}
			>
				Black to move
			</button>
		</div>
	</div>

	<div class={layout === 'vertical' ? 'grid grid-cols-2 gap-1.5' : 'space-y-1.5'}>
		{#each ['w', 'b'] as color (color)}
			<div class={layout === 'vertical' ? 'grid grid-cols-1 gap-1.5' : 'grid grid-cols-6 gap-1.5'}>
				{#each SYMBOLS as type (type)}
					{@const piece = { color: color as Color, type }}
					<button
						type="button"
						draggable="true"
						ondragstart={(e) => handleDragStart(e, piece)}
						onclick={() => onSelectBrush(isSelected(piece.color, type) ? null : piece)}
						aria-label={getPieceLabel(piece)}
						title={`Drag or click: ${getPieceLabel(piece)}`}
						class="bv-btn aspect-square rounded-md border p-1 cursor-grab active:cursor-grabbing"
						style={isSelected(piece.color, type)
							? 'background-color: var(--accent-action); border-color: var(--accent-action);'
							: 'background-color: var(--bg-canvas); border-color: var(--border-subtle);'}
					>
						{@html getPieceSvg(piece)}
					</button>
				{/each}
			</div>
		{/each}
	</div>

	<div class="flex flex-wrap gap-1.5">
		<button type="button" onclick={() => onSelectBrush(brush === 'erase' ? null : 'erase')} class="bv-btn inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer" style={brush === 'erase' ? 'background-color: var(--accent-brand); border-color: var(--accent-brand); color: #FFFDF8;' : 'background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);'}>
			<Eraser class="h-3.5 w-3.5" aria-hidden="true" /><span>Eraser</span>
		</button>
		<button type="button" onclick={onResetStart} class="bv-btn inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer" style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);">
			<RotateCcw class="h-3.5 w-3.5" aria-hidden="true" /><span>Start Pos</span>
		</button>
		<button type="button" onclick={onPawnsAndKings} class="bv-btn inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer" style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);">
			<Crown class="h-3.5 w-3.5" aria-hidden="true" /><span>Pawns & Kings</span>
		</button>
		<button type="button" onclick={onClearBoard} class="bv-btn inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer" style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);">
			<Trash class="h-3.5 w-3.5" aria-hidden="true" /><span>Clear</span>
		</button>
	</div>

	<div class="flex flex-wrap items-center justify-between gap-3 border-t pt-2.5 text-xs" style="border-color: var(--border-subtle);">
		<div class="flex flex-wrap items-center gap-2">
			<span class="font-medium" style="color: var(--text-muted);">Castling:</span>
			{#each [['K', 'W O-O'], ['Q', 'W O-O-O'], ['k', 'B O-O'], ['q', 'B O-O-O']] as [key, label] (key)}
				{@const k = key as keyof CastlingRights}
				<label class="inline-flex items-center gap-1 cursor-pointer" style="color: var(--text-primary);">
					<input type="checkbox" checked={castling[k]} onchange={() => toggleCastling(k)} />
					<span>{label}</span>
				</label>
			{/each}
		</div>

		<label class="inline-flex items-center gap-1.5" style="color: var(--text-muted);">
			<span>En Passant:</span>
			<select
				value={enPassant}
				onchange={(e) => onEnPassantChange((e.currentTarget as HTMLSelectElement).value)}
				class="rounded-md border px-2 py-0.5 font-mono text-xs"
				style="background-color: var(--bg-canvas); border-color: var(--border-subtle); color: var(--text-primary);"
			>
				<option value="-">-</option>
				{#each epOptions as ep (ep)}
					<option value={ep}>{ep}</option>
				{/each}
			</select>
		</label>
	</div>
</div>
