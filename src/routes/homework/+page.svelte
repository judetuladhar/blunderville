<script lang="ts">
	import PageShellHeader from '$lib/components/layout/PageShellHeader.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<div class="min-h-screen px-4 py-6 sm:px-6">
	<PageShellHeader title="Assigned Homework" subtitle="Overview of pinned student resources" />

	<main class="mx-auto mt-6 max-w-4xl">
		<section
			class="rounded-lg border p-6 shadow-sm"
			style="background-color: var(--bg-card); border-color: var(--border-subtle);"
		>
			{#if data.items.length > 0}
				<ul class="space-y-2.5">
					{#each data.items as item (item.id)}
						<li
							class="flex flex-wrap items-center justify-between gap-2 rounded-md border px-4 py-3 text-sm"
							style="background-color: var(--bg-canvas); border-color: var(--border-subtle);"
						>
							<div>
								<p class="font-semibold" style="color: var(--text-primary);">{item.title}</p>
								<p class="text-xs" style="color: var(--text-muted);">
									Assigned to {item.studentDisplayName} · {item.sourceType}
								</p>
							</div>
							<span class="text-xs font-mono" style="color: var(--text-muted);">
								Slot {item.slotOrder + 1}
							</span>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="text-sm" style="color: var(--text-muted);">No homework assigned yet.</p>
			{/if}
		</section>
	</main>
</div>
