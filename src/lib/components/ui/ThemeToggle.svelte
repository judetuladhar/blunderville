<script lang="ts">
	import { Moon, Sun } from '@lucide/svelte';
	import { themeStore } from '$lib/stores/theme.svelte';
</script>

<button
	type="button"
	onclick={() => themeStore.toggle()}
	aria-label={themeStore.isDark
		? 'Switch to Crinkled Cream Paper theme'
		: 'Switch to Moonlit Paper theme'}
	title={themeStore.isDark ? 'Switch to light mode' : 'Switch to dark mode'}
	class="bv-btn inline-grid grid-cols-2 gap-1 rounded-md border p-0.5 cursor-pointer"
	style="background-color: var(--bg-elevated); border-color: var(--border-subtle);"
>
	<span
		class="inline-flex items-center justify-center rounded-md p-1.5"
		style={!themeStore.isDark
			? 'background-color: var(--bg-card); color: var(--text-primary); box-shadow: 0 1px 2px rgba(0,0,0,0.08);'
			: 'color: var(--text-muted);'}
	>
		<Sun class="h-4 w-4" aria-hidden="true" />
	</span>

	<span
		class="inline-flex items-center justify-center rounded-md p-1.5"
		style={themeStore.isDark
			? 'background-color: var(--bg-card); color: var(--text-primary); box-shadow: 0 1px 2px rgba(0,0,0,0.16);'
			: 'color: var(--text-muted);'}
	>
		<Moon class="h-4 w-4" aria-hidden="true" />
	</span>
</button>
