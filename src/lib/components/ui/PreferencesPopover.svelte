<script lang="ts">
	import { SlidersHorizontal, X } from '@lucide/svelte';
	import BoardPreferencesPanel from './BoardPreferencesPanel.svelte';

	let open = $state(false);
	let containerEl = $state<HTMLDivElement | null>(null);

	function handleWindowClick(event: MouseEvent): void {
		if (!open || !containerEl) return;
		if (!containerEl.contains(event.target as Node)) {
			open = false;
		}
	}

	function handleKeydown(event: KeyboardEvent): void {
		if (open && event.key === 'Escape') {
			open = false;
		}
	}
</script>

<svelte:window onclick={handleWindowClick} onkeydown={handleKeydown} />

<div bind:this={containerEl} class="relative">
	<button
		type="button"
		onclick={() => (open = !open)}
		aria-expanded={open}
		aria-label="Board and appearance preferences"
		title="Board & Appearance"
		class="bv-btn inline-flex items-center justify-center rounded-md border p-2 cursor-pointer"
		style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
	>
		<SlidersHorizontal class="h-4 w-4" aria-hidden="true" />
	</button>

	{#if open}
		<div
			class="bv-popover-in absolute right-0 top-full z-50 mt-2 w-80 rounded-lg border p-4 shadow-lg"
			style="background-color: var(--bg-card); border-color: var(--border-subtle);"
		>
			<div class="mb-3 flex items-center justify-between gap-2 border-b pb-2" style="border-color: var(--border-subtle);">
				<span class="text-xs font-bold uppercase tracking-wide" style="color: var(--text-primary);">
					Board &amp; Appearance
				</span>
				<button
					type="button"
					onclick={() => (open = false)}
					aria-label="Close preferences"
					class="rounded p-1 cursor-pointer"
					style="color: var(--text-muted);"
				>
					<X class="h-3.5 w-3.5" aria-hidden="true" />
				</button>
			</div>
			<BoardPreferencesPanel compact={true} />
		</div>
	{/if}
</div>
