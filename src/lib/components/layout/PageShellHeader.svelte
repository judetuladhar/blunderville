<script lang="ts">
	import { ArrowLeft, Moon, Sun } from '@lucide/svelte';
	import { themeStore } from '$lib/stores/theme.svelte';

	let { title, subtitle = '' }: { title: string; subtitle?: string } = $props();
</script>

<header class="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-4">
	<div class="flex items-center gap-3">
		<a
			href="/dashboard"
			class="bv-btn inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium"
			style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
		>
			<ArrowLeft class="h-4 w-4" aria-hidden="true" />
			<span>Dashboard</span>
		</a>
		<div>
			<h1 class="text-xl font-bold tracking-tight" style="color: var(--text-primary);">
				{title}
			</h1>
			{#if subtitle}
				<p class="text-xs" style="color: var(--text-muted);">{subtitle}</p>
			{/if}
		</div>
	</div>

	<button
		type="button"
		onclick={() => themeStore.toggle()}
		aria-label="Toggle color theme"
		class="bv-btn inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm font-medium cursor-pointer"
		style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
	>
		{#if themeStore.isDark}
			<Sun class="h-4 w-4" aria-hidden="true" />
			<span>Cream Paper</span>
		{:else}
			<Moon class="h-4 w-4" aria-hidden="true" />
			<span>Moonlit</span>
		{/if}
	</button>
</header>
