<script lang="ts">
	import { Compass, FolderOpen } from '@lucide/svelte';
</script>

<div
	data-tour="dash-analysis"
	class="bv-bento-card flex flex-col justify-between rounded-lg border p-5 shadow-sm"
>
	<a href="/analysis" class="block">
		<div class="flex items-center gap-2.5">
			<Compass class="h-5 w-5" style="color: var(--accent-brand);" aria-hidden="true" />
			<h2 class="text-base font-semibold" style="color: var(--text-primary);">Analysis Board</h2>
		</div>

		<p class="mt-3 text-sm" style="color: var(--text-muted);">
			Open a solo analysis board to explore lines, load PGN or FEN positions, and review variations.
		</p>
	</a>

	<div
		class="mt-4 flex items-center justify-between gap-2 border-t pt-3 text-xs font-medium"
		style="border-color: var(--border-subtle);"
	>
		<a href="/analysis" class="hover:underline" style="color: var(--accent-action);">
			Launch workspace
		</a>
		<a
			href="/collections"
			class="inline-flex items-center gap-1 hover:underline"
			style="color: var(--accent-brand);"
		>
			<FolderOpen class="h-3.5 w-3.5" aria-hidden="true" />
			<span>Collections</span>
		</a>
	</div>
</div>
