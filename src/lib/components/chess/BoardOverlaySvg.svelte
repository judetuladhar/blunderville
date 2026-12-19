<script lang="ts">
	import { squareToSvgCenter } from '$lib/chess/boardGeometry';
	import type { ArrowColor, BoardArrow, Color, EngineArrow } from '$lib/chess/types';

	let {
		orientation,
		arrows,
		previewArrow = null,
		engineArrows = []
	}: {
		orientation: Color;
		arrows: BoardArrow[];
		previewArrow?: BoardArrow | null;
		engineArrows?: EngineArrow[];
	} = $props();

	const ARROW_HEX: Record<ArrowColor, string> = {
		green: '#2E7D5B',
		red: '#C83E3B',
		blue: '#2D6CDF',
		yellow: '#D99B26'
	};

	const ENGINE_HEX = '#38BDF8';

	function shortenSegment(
		x1: number,
		y1: number,
		x2: number,
		y2: number,
		trimEnd = 24
	): { x1: number; y1: number; x2: number; y2: number } {
		const dx = x2 - x1;
		const dy = y2 - y1;
		const len = Math.hypot(dx, dy);
		if (len <= trimEnd) {
			return { x1, y1, x2, y2 };
		}
		const ratio = (len - trimEnd) / len;
		return {
			x1,
			y1,
			x2: x1 + dx * ratio,
			y2: y1 + dy * ratio
		};
	}

	function computeLine(from: string, to: string) {
		const p1 = squareToSvgCenter(from, orientation);
		const p2 = squareToSvgCenter(to, orientation);
		return shortenSegment(p1.x, p1.y, p2.x, p2.y);
	}
</script>

<svg
	viewBox="0 0 800 800"
	class="pointer-events-none absolute inset-0 z-20 h-full w-full"
	aria-hidden="true"
>
	<defs>
		{#each Object.entries(ARROW_HEX) as [colorName, hex] (colorName)}
			<marker
				id={`bv-arrow-${colorName}`}
				viewBox="0 0 10 10"
				refX="6"
				refY="5"
				markerWidth="3.6"
				markerHeight="3.6"
				orient="auto-start-reverse"
			>
				<path d="M 0 1.2 L 9 5 L 0 8.8 z" fill={hex} />
			</marker>
		{/each}
		<marker
			id="bv-arrow-engine"
			viewBox="0 0 10 10"
			refX="6"
			refY="5"
			markerWidth="3.4"
			markerHeight="3.4"
			orient="auto-start-reverse"
		>
			<path d="M 0 1.2 L 9 5 L 0 8.8 z" fill={ENGINE_HEX} />
		</marker>
	</defs>

	{#each engineArrows as eng (`${eng.from}-${eng.to}`)}
		{@const line = computeLine(eng.from, eng.to)}
		<line
			x1={line.x1}
			y1={line.y1}
			x2={line.x2}
			y2={line.y2}
			stroke={ENGINE_HEX}
			stroke-width="14"
			stroke-linecap="round"
			opacity="0.78"
			marker-end="url(#bv-arrow-engine)"
		/>
	{/each}

	{#each arrows as arrow (`${arrow.from}-${arrow.to}-${arrow.color}`)}
		{@const line = computeLine(arrow.from, arrow.to)}
		<line
			x1={line.x1}
			y1={line.y1}
			x2={line.x2}
			y2={line.y2}
			stroke={ARROW_HEX[arrow.color]}
			stroke-width="16"
			stroke-linecap="round"
			opacity="0.82"
			marker-end={`url(#bv-arrow-${arrow.color})`}
		/>
	{/each}

	{#if previewArrow}
		{@const line = computeLine(previewArrow.from, previewArrow.to)}
		<line
			x1={line.x1}
			y1={line.y1}
			x2={line.x2}
			y2={line.y2}
			stroke={ARROW_HEX[previewArrow.color]}
			stroke-width="16"
			stroke-linecap="round"
			opacity="0.55"
			marker-end={`url(#bv-arrow-${previewArrow.color})`}
		/>
	{/if}
</svg>
