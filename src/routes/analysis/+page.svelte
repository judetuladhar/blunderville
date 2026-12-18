<script lang="ts">
	import PageShellHeader from '$lib/components/layout/PageShellHeader.svelte';
</script>

<div class="min-h-screen px-4 py-6 sm:px-6">
	<PageShellHeader title="Analysis Board" subtitle="Solo analysis workspace" />

	<main class="mx-auto mt-6 max-w-4xl">
		<section
			class="rounded-lg border p-6 shadow-sm"
			style="background-color: var(--bg-card); border-color: var(--border-subtle);"
		>
			<p class="text-sm" style="color: var(--text-muted);">
				Analysis workspace shell ready. Interactive chessboard, move trees, and PGN/FEN tools arrive in Stage 2 and Stage 3.1.
			</p>
		</section>
	</main>
</div>
