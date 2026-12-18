<script lang="ts">
	import '../app.css';
	import type { Snippet } from 'svelte';
	import { themeStore } from '$lib/stores/theme.svelte';

	let { children }: { children: Snippet } = $props();

	$effect(() => {
		themeStore.init();
	});
</script>

{@render children()}
