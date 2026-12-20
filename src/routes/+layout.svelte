<script lang="ts">
	import '../app.css';
	import type { Snippet } from 'svelte';
	import SpotlightTutorial from '$lib/components/ui/SpotlightTutorial.svelte';
	import { preferences } from '$lib/stores/preferences.svelte';
	import { themeStore } from '$lib/stores/theme.svelte';
	import type { LayoutData } from './$types';

	let { children, data }: { children: Snippet; data: LayoutData } = $props();

	$effect(() => {
		themeStore.init();
		preferences.init(data.themePrefs, data.isAuthenticated);
	});

	function handlePageShow(event: PageTransitionEvent): void {
		if (event.persisted) {
			window.location.reload();
		}
	}
</script>

<svelte:window onpageshow={handlePageShow} />

{@render children()}
<SpotlightTutorial />
