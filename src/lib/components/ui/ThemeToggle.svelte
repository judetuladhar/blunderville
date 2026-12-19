<script lang="ts">
	import { Moon, Sun } from '@lucide/svelte';
	import { themeStore } from '$lib/stores/theme.svelte';
</script>

<div
	role="group"
	aria-label="Color theme"
	class="inline-grid grid-cols-2 gap-1 rounded-md border p-0.5"
	style="background-color: var(--bg-elevated); border-color: var(--border-subtle);"
>
	<button
		type="button"
		onclick={() => themeStore.setTheme('light')}
		aria-pressed={!themeStore.isDark}
		aria-label="Crinkled Cream Paper (light theme)"
		class="bv-btn inline-flex items-center justify-center rounded-md p-1.5 cursor-pointer"
		style={!themeStore.isDark
			? 'background-color: var(--bg-card); color: var(--text-primary); box-shadow: 0 1px 2px rgba(0,0,0,0.08);'
			: 'color: var(--text-muted);'}
	>
		<Sun class="h-4 w-4" aria-hidden="true" />
	</button>

	<button
		type="button"
		onclick={() => themeStore.setTheme('dark')}
		aria-pressed={themeStore.isDark}
		aria-label="Moonlit Paper (dark theme)"
		class="bv-btn inline-flex items-center justify-center rounded-md p-1.5 cursor-pointer"
		style={themeStore.isDark
			? 'background-color: var(--bg-card); color: var(--text-primary); box-shadow: 0 1px 2px rgba(0,0,0,0.16);'
			: 'color: var(--text-muted);'}
	>
		<Moon class="h-4 w-4" aria-hidden="true" />
	</button>
</div>
