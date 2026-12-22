<script lang="ts">
	import { FILES, parseFenToBoard, RANKS } from '$lib/chess/fen';
	import { getPieceSvg } from '$lib/chess/pieces';
	import type { BoardArrow } from '$lib/chess/types';

	let {
		fen,
		arrows = [],
		lastMove = null
	}: {
		fen: string;
		arrows?: BoardArrow[];
		lastMove?: { from: string; to: string } | null;
	} = $props();

	let boardMap = $derived(parseFenToBoard(fen));
	const uid = $props.id();

	function squareCenter(sq: string): { x: number; y: number } {
		const f = FILES.indexOf(sq[0] as (typeof FILES)[number]);
		const r = RANKS.indexOf(sq[1] as (typeof RANKS)[number]);
		return { x: f * 10 + 5, y: r * 10 + 5 };
	}

	function arrowSegment(a: BoardArrow): { x1: number; y1: number; x2: number; y2: number } {
		const start = squareCenter(a.from);
		const end = squareCenter(a.to);
		const dx = end.x - start.x;
		const dy = end.y - start.y;
		const len = Math.hypot(dx, dy) || 1;
		return {
			x1: start.x,
			y1: start.y,
			x2: end.x - (dx / len) * 2.1,
			y2: end.y - (dy / len) * 2.1
		};
	}
</script>

<div
	aria-hidden="true"
	class="relative aspect-square w-full max-w-[184px] shrink-0 overflow-hidden rounded-md border select-none"
	style="border-color: var(--border-subtle);"
>
	<div class="grid h-full w-full grid-cols-8 grid-rows-8">
		{#each RANKS as rank, rIdx (rank)}
			{#each FILES as file, fIdx (`${file}${rank}`)}
				{@const sq = `${file}${rank}`}
				{@const isLight = (rIdx + fIdx) % 2 === 0}
				{@const isLast = lastMove?.from === sq || lastMove?.to === sq}
				{@const piece = boardMap[sq]}
				<div
					class="relative flex min-h-0 min-w-0 aspect-square items-center justify-center overflow-hidden"
					style={`background-color: ${isLight ? 'var(--board-light)' : 'var(--board-dark)'};`}
				>
					{#if isLast}
						<span class="pointer-events-none absolute inset-0" style="background-color: rgba(205, 178, 52, 0.36);"></span>
					{/if}
					{#if piece}
						<span
							class="relative z-10 block h-[88%] w-[88%]"
							style={piece.color === 'b' ? 'filter: drop-shadow(0 0 0.75px rgba(255,255,255,0.32));' : undefined}
						>{@html getPieceSvg(piece, 'cburnett')}</span>
					{/if}
				</div>
			{/each}
		{/each}
	</div>

	{#if arrows.length > 0}
		<svg viewBox="0 0 80 80" class="pointer-events-none absolute inset-0 z-20 h-full w-full">
			<defs>
				<marker id={`${uid}-mini-arrow-red`} viewBox="0 0 10 10" refX="7" refY="5" markerWidth="3.5" markerHeight="3.5" orient="auto-start-reverse">
					<path d="M 0 1 L 10 5 L 0 9 z" fill="rgba(200, 62, 59, 0.88)" />
				</marker>
			</defs>
			{#each arrows as arrow (`${arrow.from}${arrow.to}`)}
				{@const seg = arrowSegment(arrow)}
				<line
					x1={seg.x1}
					y1={seg.y1}
					x2={seg.x2}
					y2={seg.y2}
					stroke="rgba(200, 62, 59, 0.88)"
					stroke-width="1.85"
					stroke-linecap="round"
					marker-end={`url(#${uid}-mini-arrow-red)`}
				/>
			{/each}
		</svg>
	{/if}
</div>
