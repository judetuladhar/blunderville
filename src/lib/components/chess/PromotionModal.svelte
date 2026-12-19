<script lang="ts">
	import { squareToGridIndex } from '$lib/chess/boardGeometry';
	import { getPieceLabel, getPieceSvg } from '$lib/chess/pieces';
	import type { Color, PromotionPiece } from '$lib/chess/types';

	let {
		color,
		targetSquare,
		orientation,
		onSelect,
		onCancel
	}: {
		color: Color;
		targetSquare: string;
		orientation: Color;
		onSelect: (piece: PromotionPiece) => void;
		onCancel: () => void;
	} = $props();

	const CHOICES: PromotionPiece[] = ['q', 'r', 'b', 'n'];

	let pos = $derived(squareToGridIndex(targetSquare, orientation));
	let leftPct = $derived(pos.col * 12.5);
	let fromTop = $derived(pos.row === 0);

	function handleKeydown(event: KeyboardEvent): void {
		if (event.key === 'Escape') {
			event.preventDefault();
			onCancel();
		}
	}
</script>

<svelte:window onkeydown={handleKeydown} />

<div class="absolute inset-0 z-30">
	<button
		type="button"
		aria-label="Cancel promotion"
		onclick={onCancel}
		class="absolute inset-0 h-full w-full bg-black/35 cursor-pointer"
	></button>

	<div
		role="dialog"
		aria-modal="true"
		aria-label="Choose promotion piece"
		class="absolute z-40 flex w-[12.5%] flex-col overflow-hidden rounded-md border shadow-lg"
		style={`left: ${leftPct}%; ${fromTop ? 'top: 0;' : 'bottom: 0;'} background-color: var(--bg-card); border-color: var(--border-subtle);`}
	>
		{#each fromTop ? CHOICES : [...CHOICES].reverse() as pieceType (pieceType)}
			{@const piece = { color, type: pieceType }}
			<button
				type="button"
				onclick={() => onSelect(pieceType)}
				aria-label={`Promote to ${getPieceLabel(piece)}`}
				class="bv-btn aspect-square w-full p-1.5 hover:bg-black/10 cursor-pointer"
			>
				{@html getPieceSvg(piece)}
			</button>
		{/each}
	</div>
</div>
