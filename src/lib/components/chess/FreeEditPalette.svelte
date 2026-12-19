<script lang="ts">
	import { Eraser, RotateCcw, Trash } from '@lucide/svelte';
	import { getPieceLabel, getPieceSvg } from '$lib/chess/pieces';
	import type { Color, FreeEditBrush, PieceSymbol } from '$lib/chess/types';

	let {
		brush,
		turn,
		onSelectBrush,
		onTurnChange,
		onResetStart,
		onClearBoard
	}: {
		brush: FreeEditBrush;
		turn: Color;
		onSelectBrush: (next: FreeEditBrush) => void;
		onTurnChange: (nextTurn: Color) => void;
		onResetStart: () => void;
		onClearBoard: () => void;
	} = $props();

	const SYMBOLS: PieceSymbol[] = ['k', 'q', 'r', 'b', 'n', 'p'];

	function isSelected(color: Color, type: PieceSymbol): boolean {
		return brush !== null && brush !== 'erase' && brush.color === color && brush.type === type;
	}
</script>

<div
	class="rounded-lg border p-3.5 space-y-3"
	style="background-color: var(--bg-card); border-color: var(--border-subtle);"
>
	<div class="flex flex-wrap items-center justify-between gap-2">
		<span class="text-xs font-semibold uppercase tracking-wide" style="color: var(--text-muted);">
			Free-Edit Palette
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

	<div class="space-y-1.5">
		{#each ['w', 'b'] as color (color)}
			<div class="grid grid-cols-6 gap-1.5">
				{#each SYMBOLS as type (type)}
					{@const piece = { color: color as Color, type }}
					<button
						type="button"
						onclick={() => onSelectBrush(isSelected(piece.color, type) ? null : piece)}
						aria-label={getPieceLabel(piece)}
						class="bv-btn aspect-square rounded-md border p-1 cursor-pointer"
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

	<div class="flex flex-wrap gap-2">
		<button
			type="button"
			onclick={() => onSelectBrush(brush === 'erase' ? null : 'erase')}
			class="bv-btn inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium cursor-pointer"
			style={brush === 'erase'
				? 'background-color: var(--accent-brand); border-color: var(--accent-brand); color: #FFFDF8;'
				: 'background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);'}
		>
			<Eraser class="h-3.5 w-3.5" aria-hidden="true" />
			<span>Eraser</span>
		</button>

		<button
			type="button"
			onclick={onResetStart}
			class="bv-btn inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium cursor-pointer"
			style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
		>
			<RotateCcw class="h-3.5 w-3.5" aria-hidden="true" />
			<span>Start Pos</span>
		</button>

		<button
			type="button"
			onclick={onClearBoard}
			class="bv-btn inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium cursor-pointer"
			style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
		>
			<Trash class="h-3.5 w-3.5" aria-hidden="true" />
			<span>Clear</span>
		</button>
	</div>
</div>
