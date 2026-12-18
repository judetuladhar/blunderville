<script lang="ts">
	import { ArrowUpRight, Compass } from '@lucide/svelte';
</script>

<a
	href="/analysis"
	class="bv-btn group flex flex-col justify-between rounded-lg border p-5 shadow-sm hover:shadow-md"
	style="background-color: var(--bg-card); border-color: var(--border-subtle);"
>
	<div>
		<div class="flex items-start justify-between gap-3">
			<div class="flex items-center gap-2.5">
				<Compass class="h-5 w-5" style="color: var(--accent-brand);" aria-hidden="true" />
				<h2 class="text-base font-semibold" style="color: var(--text-primary);">Analysis Board</h2>
			</div>
			<ArrowUpRight class="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" style="color: var(--text-muted);" aria-hidden="true" />
		</div>

		<p class="mt-3 text-sm" style="color: var(--text-muted);">
			Open a solo analysis board to explore lines, load PGN or FEN positions, and review variations.
		</p>
	</div>

	<div
		class="mt-4 border-t pt-3 text-xs font-medium"
		style="border-color: var(--border-subtle); color: var(--accent-action);"
	>
		Launch workspace
	</div>
</a>
