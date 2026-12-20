<script lang="ts">
	import { QrCode, Search } from '@lucide/svelte';
	import type { ConnectionGroupFilter, FriendsFilterState } from '$lib/types/friends';

	let {
		filter = $bindable(),
		onOpenQr
	}: {
		filter: FriendsFilterState;
		onOpenQr: () => void;
	} = $props();

	const GROUPS: Array<{ id: ConnectionGroupFilter; label: string }> = [
		{ id: 'all', label: 'All' },
		{ id: 'friends', label: 'Friends' },
		{ id: 'coaches', label: 'Coaches' },
		{ id: 'students', label: 'Students' }
	];
</script>

<section
	class="space-y-3 rounded-lg border p-4 shadow-sm"
	style="background-color: var(--bg-card); border-color: var(--border-subtle);"
>
	<div class="flex flex-wrap items-center justify-between gap-2">
		<div class="flex flex-wrap items-center gap-1 rounded-md border p-1" style="background-color: var(--bg-elevated); border-color: var(--border-subtle);">
			{#each GROUPS as g (g.id)}
				<button
					type="button"
					onclick={() => (filter = { ...filter, group: g.id })}
					class="rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer"
					style={filter.group === g.id
						? 'background-color: var(--bg-card); color: var(--text-primary); box-shadow: 0 1px 2px rgba(0,0,0,0.08);'
						: 'color: var(--text-muted);'}
				>
					{g.label}
				</button>
			{/each}
		</div>

		<button
			type="button"
			onclick={onOpenQr}
			class="bv-btn inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold text-[#FFFDF8] cursor-pointer"
			style="background-color: var(--accent-brand);"
		>
			<QrCode class="h-3.5 w-3.5" aria-hidden="true" />
			<span>Share My Code / QR</span>
		</button>
	</div>

	<div class="grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_auto_auto_auto]">
		<div class="relative">
			<Search
				class="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2"
				style="color: var(--text-muted);"
				aria-hidden="true"
			/>
			<input
				type="search"
				bind:value={filter.query}
				placeholder="Search by name or @username..."
				aria-label="Search connections"
				class="w-full rounded-md border py-1.5 pl-8 pr-3 text-xs"
				style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
			/>
		</div>

		<label class="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium cursor-pointer" style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);">
			<input type="checkbox" bind:checked={filter.onlineOnly} />
			<span>Online Only</span>
		</label>

		<input
			type="number"
			min="100"
			max="3500"
			bind:value={filter.minElo}
			placeholder="Min Elo"
			aria-label="Minimum Elo"
			class="w-24 rounded-md border px-2.5 py-1.5 text-xs font-mono"
			style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
		/>

		<input
			type="number"
			min="100"
			max="3500"
			bind:value={filter.maxElo}
			placeholder="Max Elo"
			aria-label="Maximum Elo"
			class="w-24 rounded-md border px-2.5 py-1.5 text-xs font-mono"
			style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
		/>
	</div>
</section>
