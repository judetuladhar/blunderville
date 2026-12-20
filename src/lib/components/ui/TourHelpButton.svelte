<script lang="ts">
	import { page } from '$app/state';
	import { HelpCircle } from '@lucide/svelte';
	import { tour } from '$lib/stores/tour.svelte';
	import { getTourStepsForPath } from '$lib/tour/steps';

	let hasTour = $derived(getTourStepsForPath(page.url.pathname).length > 0);
</script>

{#if hasTour}
	<button
		type="button"
		onclick={() => tour.start(page.url.pathname)}
		aria-label="Start guided page tour"
		title="Page guide"
		class="bv-btn inline-flex h-8 w-8 items-center justify-center rounded-md border transition-colors cursor-pointer"
		style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
	>
		<HelpCircle class="h-4 w-4" aria-hidden="true" />
	</button>
{/if}
