<script lang="ts">
	import PageShellHeader from '$lib/components/layout/PageShellHeader.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<div class="min-h-screen px-4 py-6 sm:px-6">
	<PageShellHeader title="Host Launchpad" subtitle="Configure and launch a live classroom" />

	<main class="mx-auto mt-6 max-w-4xl">
		<section
			class="rounded-lg border p-6 shadow-sm"
			style="background-color: var(--bg-card); border-color: var(--border-subtle);"
		>
			{#if data.selected}
				<div class="flex flex-wrap items-center justify-between gap-3">
					<div>
						<h2 class="text-lg font-bold" style="color: var(--text-primary);">
							{data.selected.title}
						</h2>
						<p class="mt-1 text-sm" style="color: var(--text-muted);">
							{data.selected.description || 'No description'}
						</p>
					</div>
					{#if data.selected.joinCode}
						<a
							href={`/rooms/${data.selected.joinCode}`}
							class="bv-btn rounded-md px-4 py-2 text-sm font-semibold text-[#FFFDF8]"
							style="background-color: var(--accent-action);"
						>
							Enter Room ({data.selected.joinCode})
						</a>
					{/if}
				</div>
			{:else}
				<p class="text-sm" style="color: var(--text-muted);">
					Host Launchpad shell ready. Full 3-column room launchpad arrives in Stage 2.3.
				</p>
			{/if}
		</section>
	</main>
</div>
