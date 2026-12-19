<script lang="ts">
	import type { RatingHistoryPoint, RatingSeries } from '$lib/types/profile';

	let { seriesList }: { seriesList: RatingSeries[] } = $props();

	let selectedIndex = $state(0);
	let hoverIndex = $state<number | null>(null);

	$effect(() => {
		if (selectedIndex >= seriesList.length) {
			selectedIndex = 0;
		}
		hoverIndex = null;
	});

	let activeSeries = $derived(seriesList[selectedIndex] ?? null);

	const WIDTH = 600;
	const HEIGHT = 200;
	const PAD_LEFT = 44;
	const PAD_RIGHT = 16;
	const PAD_TOP = 18;
	const PAD_BOTTOM = 28;
	const PLOT_W = WIDTH - PAD_LEFT - PAD_RIGHT;
	const PLOT_H = HEIGHT - PAD_TOP - PAD_BOTTOM;

	let bounds = $derived.by(() => {
		const pts = activeSeries?.points ?? [];
		if (pts.length === 0) return { min: 1000, max: 1600, mid: 1300 };
		const ratings = pts.map((p) => p.rating);
		const rawMin = Math.min(...ratings);
		const rawMax = Math.max(...ratings);
		const pad = Math.max(25, Math.round((rawMax - rawMin) * 0.12));
		const min = Math.floor((rawMin - pad) / 10) * 10;
		const max = Math.ceil((rawMax + pad) / 10) * 10;
		return { min, max, mid: Math.round((min + max) / 2) };
	});

	function pointX(idx: number, total: number): number {
		if (total <= 1) return PAD_LEFT + PLOT_W / 2;
		return PAD_LEFT + (idx / (total - 1)) * PLOT_W;
	}

	function pointY(rating: number): number {
		const span = Math.max(10, bounds.max - bounds.min);
		return PAD_TOP + ((bounds.max - rating) / span) * PLOT_H;
	}

	let coords = $derived.by(() => {
		const pts = activeSeries?.points ?? [];
		return pts.map((pt, idx) => ({
			x: pointX(idx, pts.length),
			y: pointY(pt.rating),
			pt
		}));
	});

	let polylinePoints = $derived(coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' '));
	let hovered = $derived(
		hoverIndex !== null && coords[hoverIndex] ? coords[hoverIndex] : (coords.at(-1) ?? null)
	);

	function handleSvgPointerMove(event: PointerEvent): void {
		if (coords.length === 0) return;
		const svg = event.currentTarget as SVGSVGElement;
		const rect = svg.getBoundingClientRect();
		if (rect.width <= 0) return;
		const relX = ((event.clientX - rect.left) / rect.width) * WIDTH;
		let bestIdx = 0;
		let bestDist = Infinity;
		for (let i = 0; i < coords.length; i += 1) {
			const d = Math.abs(coords[i].x - relX);
			if (d < bestDist) {
				bestDist = d;
				bestIdx = i;
			}
		}
		hoverIndex = bestIdx;
	}
</script>

{#if seriesList.length > 0 && activeSeries}
	<div class="space-y-3">
		<div class="flex flex-wrap items-center justify-between gap-2">
			<div class="flex flex-wrap gap-1">
				{#each seriesList as series, idx (`${series.platform}-${series.control}`)}
					<button
						type="button"
						onclick={() => {
							selectedIndex = idx;
							hoverIndex = null;
						}}
						class="bv-btn rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer"
						style={selectedIndex === idx
							? 'background-color: var(--accent-brand); border-color: var(--accent-brand); color: #FFFDF8;'
							: 'background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);'}
					>
						{series.label}
					</button>
				{/each}
			</div>

			{#if hovered}
				<div class="font-mono text-xs" style="color: var(--text-primary);">
					<span style="color: var(--text-muted);">{hovered.pt.date}</span>
					<span class="ml-2 font-bold" style="color: var(--accent-brand);">{hovered.pt.rating}</span>
				</div>
			{/if}
		</div>

		<div
			class="rounded-md border p-2"
			style="background-color: var(--bg-canvas); border-color: var(--border-subtle);"
		>
			<svg
				viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
				class="h-44 w-full select-none"
				role="img"
				aria-label={`${activeSeries.label} rating history chart`}
				onpointermove={handleSvgPointerMove}
				onpointerleave={() => (hoverIndex = null)}
			>
				{#each [bounds.max, bounds.mid, bounds.min] as tick (tick)}
					{@const y = pointY(tick)}
					<line
						x1={PAD_LEFT}
						y1={y}
						x2={WIDTH - PAD_RIGHT}
						y2={y}
						stroke="var(--border-subtle)"
						stroke-dasharray="3 3"
						stroke-width="1"
					/>
					<text
						x={PAD_LEFT - 6}
						y={y + 4}
						text-anchor="end"
						font-size="10"
						fill="var(--text-muted)"
					>
						{tick}
					</text>
				{/each}

				{#if coords.length > 1}
					<polyline
						fill="none"
						stroke="var(--accent-brand)"
						stroke-width="2.25"
						stroke-linecap="round"
						stroke-linejoin="round"
						points={polylinePoints}
					/>
				{/if}

				{#if hovered}
					<line
						x1={hovered.x}
						y1={PAD_TOP}
						x2={hovered.x}
						y2={HEIGHT - PAD_BOTTOM}
						stroke="var(--border-subtle)"
						stroke-width="1"
					/>
					<circle
						cx={hovered.x}
						cy={hovered.y}
						r="4"
						fill="var(--accent-action)"
						stroke="var(--bg-card)"
						stroke-width="1.5"
					/>
				{/if}

				{#if activeSeries.points.length > 0}
					<text x={PAD_LEFT} y={HEIGHT - 8} text-anchor="start" font-size="10" fill="var(--text-muted)">
						{activeSeries.points[0].date}
					</text>
					<text x={WIDTH - PAD_RIGHT} y={HEIGHT - 8} text-anchor="end" font-size="10" fill="var(--text-muted)">
						{activeSeries.points.at(-1)?.date}
					</text>
				{/if}
			</svg>
		</div>
	</div>
{:else}
	<p class="text-xs" style="color: var(--text-muted);">
		No rating history points cached yet. Click Refresh Ratings to fetch live telemetry.
	</p>
{/if}
