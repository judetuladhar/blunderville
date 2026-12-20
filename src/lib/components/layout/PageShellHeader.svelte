<script lang="ts">
	import { ArrowLeft } from '@lucide/svelte';
	import PreferencesPopover from '$lib/components/ui/PreferencesPopover.svelte';
	import ThemeToggle from '$lib/components/ui/ThemeToggle.svelte';
	import TourHelpButton from '$lib/components/ui/TourHelpButton.svelte';

	let { title, subtitle = '' }: { title: string; subtitle?: string } = $props();
</script>

<header class="mx-auto grid w-full max-w-5xl grid-cols-[1fr_auto_1fr] items-center gap-3">
	<div class="justify-self-start">
		<a
			href="/dashboard"
			class="bv-btn inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium"
			style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
		>
			<ArrowLeft class="h-4 w-4" aria-hidden="true" />
			<span class="hidden sm:inline">Dashboard</span>
		</a>
	</div>

	<div class="text-center">
		<h1 class="text-xl font-bold tracking-tight" style="color: var(--text-primary);">
			{title}
		</h1>
		{#if subtitle}
			<p class="text-xs" style="color: var(--text-muted);">{subtitle}</p>
		{/if}
	</div>

	<div class="flex items-center gap-2 justify-self-end">
		<TourHelpButton />
		<PreferencesPopover />
		<ThemeToggle />
	</div>
</header>
