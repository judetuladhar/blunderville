<script lang="ts">
	import { Moon, Sun } from '@lucide/svelte';
	import { themeStore } from '$lib/stores/theme.svelte';
</script>

<main class="min-h-screen flex items-center justify-center p-6">
	<section
		class="w-full max-w-md rounded-lg border p-6 shadow-sm"
		style="background-color: var(--bg-card); border-color: var(--border-subtle);"
	>
		<div class="flex items-center justify-between gap-4">
			<div>
				<h1 class="text-xl font-semibold tracking-tight" style="color: var(--accent-brand);">
					Blunderville
				</h1>
				<p class="mt-1 text-sm" style="color: var(--text-muted);">
					{themeStore.isDark ? 'Moonlit Paper' : 'Crinkled Cream Paper'}
				</p>
			</div>

			<button
				type="button"
				onclick={() => themeStore.toggle()}
				aria-label={themeStore.isDark ? 'Switch to Crinkled Cream Paper theme' : 'Switch to Moonlit Paper theme'}
				class="bv-btn inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium cursor-pointer"
				style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
			>
				{#if themeStore.isDark}
					<Sun class="h-4 w-4" aria-hidden="true" />
					<span>Light</span>
				{:else}
					<Moon class="h-4 w-4" aria-hidden="true" />
					<span>Dark</span>
				{/if}
			</button>
		</div>

		<div
			class="mt-5 rounded-md border p-4 text-sm"
			style="background-color: var(--bg-elevated); border-color: var(--border-subtle);"
		>
			<p style="color: var(--text-primary);">
				Milestone 1.1 bootstrap active. Cloudflare Workers, D1, and ClassroomSessionDO bindings are configured.
			</p>
		</div>
	</section>
</main>
