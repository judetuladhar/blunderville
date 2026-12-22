<script lang="ts">
	import { ChevronDown, SlidersHorizontal } from '@lucide/svelte';
	import type { ExplorerFilters } from '$lib/chess/mastersClient';

	let {
		filters = $bindable(),
		clientToken = $bindable('')
	}: {
		filters: ExplorerFilters;
		clientToken: string;
	} = $props();

	let open = $state(false);
	let containerEl: HTMLDivElement | undefined = $state();

	const RATING_BRACKETS = [1000, 1200, 1400, 1600, 1800, 2000, 2200, 2500];
	const SPEEDS = ['bullet', 'blitz', 'rapid', 'classical'];

	function toggleRating(val: number): void {
		const has = filters.ratings.includes(val);
		const next = has ? filters.ratings.filter((r) => r !== val) : [...filters.ratings, val].sort((a, b) => a - b);
		if (next.length > 0) filters = { ...filters, ratings: next };
	}

	function toggleSpeed(val: string): void {
		const has = filters.speeds.includes(val);
		const next = has ? filters.speeds.filter((s) => s !== val) : [...filters.speeds, val];
		if (next.length > 0) filters = { ...filters, speeds: next };
	}

	function handleWindowClick(event: MouseEvent): void {
		if (!open || !containerEl) return;
		if (!containerEl.contains(event.target as Node)) open = false;
	}

	function handleWindowKeydown(event: KeyboardEvent): void {
		if (open && event.key === 'Escape') open = false;
	}
</script>

<svelte:window onclick={handleWindowClick} onkeydown={handleWindowKeydown} />

<div bind:this={containerEl} class="relative">
	<button
		type="button"
		onclick={() => (open = !open)}
		aria-expanded={open}
		class="bv-btn inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium cursor-pointer"
		style={open
			? 'background-color: var(--accent-brand); border-color: var(--accent-brand); color: #FFFDF8;'
			: 'background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);'}
	>
		<SlidersHorizontal class="h-3 w-3" aria-hidden="true" />
		<span>Filters</span>
		<ChevronDown class="h-3 w-3 transition-transform {open ? 'rotate-180' : ''}" aria-hidden="true" />
	</button>

	{#if open}
		<div
			role="dialog"
			aria-label="Opening explorer filters"
			class="bv-popover-in absolute right-0 top-full z-40 mt-2 w-72 space-y-3 rounded-lg border p-3 text-xs shadow-xl"
			style="background-color: var(--bg-card); border-color: var(--border-subtle);"
		>
			{#if filters.db === 'lichess'}
				<div class="space-y-1.5">
					<span class="block text-[11px] font-bold uppercase tracking-wide" style="color: var(--text-muted);">
						Rating Brackets
					</span>
					<div class="flex flex-wrap gap-1">
						{#each RATING_BRACKETS as r (r)}
							{@const active = filters.ratings.includes(r)}
							<button
								type="button"
								onclick={() => toggleRating(r)}
								class="rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-semibold cursor-pointer"
								style={active
									? 'background-color: var(--accent-action); border-color: var(--accent-action); color: #FFFDF8;'
									: 'background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-muted);'}
							>
								{r}
							</button>
						{/each}
					</div>
				</div>

				<div class="space-y-1.5">
					<span class="block text-[11px] font-bold uppercase tracking-wide" style="color: var(--text-muted);">
						Time Controls
					</span>
					<div class="flex flex-wrap gap-1">
						{#each SPEEDS as s (s)}
							{@const active = filters.speeds.includes(s)}
							<button
								type="button"
								onclick={() => toggleSpeed(s)}
								class="rounded-md border px-2 py-0.5 text-[11px] font-medium capitalize cursor-pointer"
								style={active
									? 'background-color: var(--accent-action); border-color: var(--accent-action); color: #FFFDF8;'
									: 'background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-muted);'}
							>
								{s}
							</button>
						{/each}
					</div>
				</div>
			{/if}

			<div class="grid grid-cols-2 gap-2">
				<label class="space-y-1">
					<span class="block text-[10px] font-semibold" style="color: var(--text-muted);">
						Since ({filters.db === 'masters' ? 'YYYY' : 'YYYY-MM'})
					</span>
					<input
						type="text"
						bind:value={filters.since}
						placeholder={filters.db === 'masters' ? '1990' : '2020-01'}
						class="w-full rounded-md border px-2 py-1 text-xs"
						style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
					/>
				</label>
				<label class="space-y-1">
					<span class="block text-[10px] font-semibold" style="color: var(--text-muted);">
						Until ({filters.db === 'masters' ? 'YYYY' : 'YYYY-MM'})
					</span>
					<input
						type="text"
						bind:value={filters.until}
						placeholder={filters.db === 'masters' ? '2026' : '2026-12'}
						class="w-full rounded-md border px-2 py-1 text-xs"
						style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
					/>
				</label>
			</div>

			{#if filters.db === 'lichess'}
				<label class="block space-y-1 border-t pt-2" style="border-color: var(--border-subtle);">
					<span class="block text-[10px] font-semibold" style="color: var(--text-muted);">
						Optional Lichess API Token (saved in browser)
					</span>
					<input
						type="password"
						bind:value={clientToken}
						placeholder="lip_..."
						class="w-full rounded-md border px-2 py-1 text-xs"
						style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
					/>
				</label>
			{/if}
		</div>
	{/if}
</div>
