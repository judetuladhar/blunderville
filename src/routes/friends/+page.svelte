<script lang="ts">
	import PageShellHeader from '$lib/components/layout/PageShellHeader.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<div class="min-h-screen px-4 py-6 sm:px-6">
	<PageShellHeader
		title="Friends"
		subtitle={`${data.friends.onlineCount} online · ${data.friends.totalCount} total`}
	/>

	<main class="mx-auto mt-6 max-w-3xl">
		<section
			class="rounded-lg border p-6 shadow-sm"
			style="background-color: var(--bg-card); border-color: var(--border-subtle);"
		>
			{#if data.friends.items.length > 0}
				<ul class="space-y-2.5">
					{#each data.friends.items as friend (friend.id)}
						<li
							class="flex items-center justify-between gap-3 rounded-md border px-4 py-3"
							style="background-color: var(--bg-canvas); border-color: var(--border-subtle);"
						>
							<div class="flex items-center gap-2.5">
								<span
									class="h-2.5 w-2.5 rounded-full"
									style={`background-color: ${friend.online ? 'var(--accent-action)' : 'var(--border-subtle)'};`}
									aria-hidden="true"
								></span>
								<div>
									<p class="text-sm font-semibold" style="color: var(--text-primary);">
										{friend.displayName}
									</p>
									<p class="text-xs" style="color: var(--text-muted);">@{friend.username}</p>
								</div>
							</div>
							<span class="text-xs" style="color: var(--text-muted);">
								{friend.online ? 'Online' : 'Offline'}
							</span>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="text-sm" style="color: var(--text-muted);">No friends added yet.</p>
			{/if}
		</section>
	</main>
</div>
