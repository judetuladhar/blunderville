<script lang="ts">
	import { ExternalLink } from '@lucide/svelte';
	import PageShellHeader from '$lib/components/layout/PageShellHeader.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<div class="min-h-screen px-4 py-6 sm:px-6">
	<PageShellHeader title="Profile" subtitle={`@${data.user.username}`} />

	<main class="mx-auto mt-6 max-w-3xl">
		<section
			class="rounded-lg border p-6 shadow-sm"
			style="background-color: var(--bg-card); border-color: var(--border-subtle);"
		>
			<h2 class="text-lg font-bold" style="color: var(--text-primary);">{data.user.displayName}</h2>
			{#if data.user.bio}
				<p class="mt-2 text-sm" style="color: var(--text-muted);">{data.user.bio}</p>
			{/if}

			<div class="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
				<div
					class="rounded-md border p-3.5"
					style="background-color: var(--bg-canvas); border-color: var(--border-subtle);"
				>
					<p class="text-xs font-medium" style="color: var(--text-muted);">Chess.com</p>
					<p class="mt-1 text-sm font-semibold" style="color: var(--text-primary);">
						{data.user.chesscomUsername ?? 'Not linked'}
					</p>
				</div>
				<div
					class="rounded-md border p-3.5"
					style="background-color: var(--bg-canvas); border-color: var(--border-subtle);"
				>
					<p class="text-xs font-medium" style="color: var(--text-muted);">Lichess</p>
					<p class="mt-1 text-sm font-semibold" style="color: var(--text-primary);">
						{data.user.lichessUsername ?? 'Not linked'}
					</p>
				</div>
			</div>

			{#if data.user.chesscomUsername || data.user.lichessUsername}
				<div class="mt-5">
					<a
						href="https://www.openingtree.com/"
						target="_blank"
						rel="noopener noreferrer"
						class="bv-btn inline-flex items-center gap-2 rounded-md border px-4 py-2 text-sm font-medium"
						style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--accent-action);"
					>
						<span>Explore Repertoire on OpeningTree</span>
						<ExternalLink class="h-4 w-4" aria-hidden="true" />
					</a>
				</div>
			{/if}
		</section>
	</main>
</div>
