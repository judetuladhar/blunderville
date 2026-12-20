<script lang="ts">
	import { getGlideTransformStyle, HIGHLIGHT_FILL } from '$lib/chess/boardGeometry';
	import type { GlyphMeta } from '$lib/chess/glyphs';
	import type { LegalDestination } from '$lib/chess/moveTree';
	import { getPieceLabel, getPieceSvg } from '$lib/chess/pieces';
	import type { ArrowColor, Piece } from '$lib/chess/types';
	import { preferences } from '$lib/stores/preferences.svelte';

	let {
		sq,
		rank,
		file,
		rIdx,
		fIdx,
		isLight,
		piece,
		isSelected,
		isLastMove,
		legal,
		hlColor,
		isChecked,
		hideForDrag,
		glidePiece,
		glyphBadgeMeta,
		isGlyphTarget,
		onKeyboardClick
	}: {
		sq: string;
		rank: string;
		file: string;
		rIdx: number;
		fIdx: number;
		isLight: boolean;
		piece: Piece | undefined;
		isSelected: boolean;
		isLastMove: boolean;
		legal: LegalDestination | undefined;
		hlColor: ArrowColor | undefined;
		isChecked: boolean;
		hideForDrag: boolean;
		glidePiece: { square: string; dxPct: number; dyPct: number; active: boolean } | null;
		glyphBadgeMeta: GlyphMeta | null;
		isGlyphTarget: boolean;
		onKeyboardClick: (event: MouseEvent, sq: string) => void;
	} = $props();
</script>

<button
	type="button"
	onclick={(e) => onKeyboardClick(e, sq)}
	aria-label={piece ? `${sq}: ${getPieceLabel(piece)}` : sq}
	class="relative flex items-center justify-center focus-visible:z-30"
	style={`background-color: ${isLight ? 'var(--board-light)' : 'var(--board-dark)'};`}
>
	{#if isLastMove}
		<span class="pointer-events-none absolute inset-0 z-[6]" style="background-color: var(--board-highlight);"></span>
	{/if}
	{#if isSelected}
		<span class="pointer-events-none absolute inset-0 z-[6] bg-amber-400/40"></span>
	{/if}
	{#if hlColor}
		<span class="pointer-events-none absolute inset-0 z-[6]" style={`background-color: ${HIGHLIGHT_FILL[hlColor]};`}></span>
	{/if}
	{#if isChecked}
		<span
			class="pointer-events-none absolute inset-0 z-[6]"
			style="background: radial-gradient(circle, rgba(220,38,38,0.78) 0%, rgba(220,38,38,0) 76%);"
		></span>
	{/if}

	{#if piece && !hideForDrag}
		<span
			class="pointer-events-none relative z-10 h-[90%] w-[90%]"
			style={getGlideTransformStyle(glidePiece, sq)}
		>
			{@html getPieceSvg(piece, preferences.pieceSet)}
		</span>
	{/if}

	{#if glyphBadgeMeta && isGlyphTarget}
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
		<span class="pointer-events-none absolute left-0.5 top-0.5 z-10 text-[10px] font-bold leading-none" style={`color: ${isLight ? 'var(--board-dark)' : 'var(--board-light)'};`}>{rank}</span>
	{/if}
	{#if rIdx === 7}
		<span class="pointer-events-none absolute bottom-0.5 right-0.5 z-10 text-[10px] font-bold leading-none" style={`color: ${isLight ? 'var(--board-dark)' : 'var(--board-light)'};`}>{file}</span>
	{/if}
</button>
