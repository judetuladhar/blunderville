<script lang="ts">
	import StaticMiniBoard from '$lib/components/landing/StaticMiniBoard.svelte';
	import type { BoardArrow } from '$lib/chess/types';

	const QB3_FEN = 'rn1qkb1r/ppp2ppp/5n2/4p3/2B1P3/1Q6/PPP2PPP/RNB1K2R b KQkq - 3 7';
	const QB3_LAST_MOVE = { from: 'f3', to: 'b3' };
	const COACH_ARROWS: BoardArrow[] = [
		{ from: 'b3', to: 'b7', color: 'red' },
		{ from: 'b3', to: 'f7', color: 'red' }
	];
</script>

<section id="two-views" class="mx-auto w-full max-w-6xl py-10">
	<div class="mx-auto max-w-xl space-y-2 text-center">
		<h2 class="text-balance text-2xl font-bold tracking-tight" style="color: var(--text-primary);">
			One lesson. Two views.
		</h2>
		<p class="text-balance text-sm leading-relaxed" style="color: var(--text-muted);">
			Students only receive the moves you have actually reached, never the answers waiting further
			down the tree.
		</p>
	</div>

	<div class="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-2">
		<div
			class="rounded-lg border p-5 shadow-sm"
			style="background-color: var(--bg-card); border-color: var(--border-subtle);"
		>
			<div class="flex items-center justify-between gap-2 border-b pb-3" style="border-color: var(--border-subtle);">
				<span class="inline-flex items-center gap-2 text-xs font-bold" style="color: var(--text-primary);">
					<span class="h-2 w-2 rounded-full" style="background-color: var(--accent-brand);"></span>
					<span>Coach view</span>
				</span>
				<span class="text-xs font-medium" style="color: var(--text-muted);">Morphy Opera Game</span>
			</div>

			<div class="mt-4 flex flex-col gap-4 sm:flex-row sm:items-start">
				<StaticMiniBoard fen={QB3_FEN} lastMove={QB3_LAST_MOVE} arrows={COACH_ARROWS} />

				<div class="min-w-0 flex-1 space-y-3 text-xs">
					<div class="flex flex-wrap items-center gap-1.5 font-mono">
						<span style="color: var(--text-muted);">6.</span>
						<span class="rounded-md px-1.5 py-0.5" style="background-color: var(--bg-elevated); color: var(--text-primary);">Bc4</span>
						<span class="rounded-md px-1.5 py-0.5" style="background-color: var(--bg-elevated); color: var(--text-primary);">Nf6</span>
						<span style="color: var(--text-muted);">7.</span>
						<span class="rounded-md px-1.5 py-0.5 font-bold text-[#FFFDF8]" style="background-color: #185A3F;">Qb3</span>
						<span style="color: var(--text-muted);">7... Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5!!</span>
					</div>

					<div
						class="rounded-md border px-3 py-2 font-mono text-[11px]"
						style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-muted);"
					>
						Coach sideline: (7... b6 8. Bxf7+ Kd7 9. Qe6#)
					</div>

					<div
						class="rounded-md border px-3 py-2 text-xs"
						style="background-color: var(--bg-canvas); border-color: var(--border-subtle); color: var(--text-primary);"
					>
						<span class="font-semibold" style="color: var(--accent-brand);">Private coach note:</span>
						Ask whether Black should defend b7 or f7.
					</div>
				</div>
			</div>
		</div>

		<div
			class="rounded-lg border p-5 shadow-sm"
			style="background-color: var(--bg-card); border-color: var(--border-subtle);"
		>
			<div class="flex items-center justify-between gap-2 border-b pb-3" style="border-color: var(--border-subtle);">
				<span class="inline-flex items-center gap-2 text-xs font-bold" style="color: var(--text-primary);">
					<span class="h-2 w-2 rounded-full" style="background-color: var(--accent-action);"></span>
					<span>Student view</span>
				</span>
				<span class="text-xs font-medium" style="color: var(--text-muted);">Played-Only mode</span>
			</div>

			<div class="mt-4 flex flex-col gap-4 sm:flex-row sm:items-start">
				<StaticMiniBoard fen={QB3_FEN} lastMove={QB3_LAST_MOVE} />

				<div class="min-w-0 flex-1 space-y-3 text-xs">
					<div class="flex flex-wrap items-center gap-1.5 font-mono">
						<span style="color: var(--text-muted);">6.</span>
						<span class="rounded-md px-1.5 py-0.5" style="background-color: var(--bg-elevated); color: var(--text-primary);">Bc4</span>
						<span class="rounded-md px-1.5 py-0.5" style="background-color: var(--bg-elevated); color: var(--text-primary);">Nf6</span>
						<span style="color: var(--text-muted);">7.</span>
						<span class="rounded-md px-1.5 py-0.5 font-bold text-[#FFFDF8]" style="background-color: #185A3F;">Qb3</span>
					</div>

					<div
						class="rounded-md border border-dashed px-3 py-3 text-xs"
						style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-muted);"
					>
						Next moves appear when your coach plays them. Future sidelines and private coach notes
						are stripped before leaving the server.
					</div>
				</div>
			</div>
		</div>
	</div>
</section>
