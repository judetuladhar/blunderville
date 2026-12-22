<script lang="ts">
	import { Clock, FolderPlus, Layers, Trash2 } from '@lucide/svelte';
	import type { SavedStudySummary, StudyFolderItem } from '$lib/types/studies';

	let {
		collections,
		studies,
		recentCount,
		activeBucket,
		newCollectionName = $bindable(),
		errorMessage,
		statusMessage,
		onSelectBucket,
		onCreateCollection,
		onDeleteCollection
	}: {
		collections: StudyFolderItem[];
		studies: SavedStudySummary[];
		recentCount: number;
		activeBucket: 'recent' | 'all' | string;
		newCollectionName: string;
		errorMessage: string;
		statusMessage: string;
		onSelectBucket: (bucket: 'recent' | 'all' | string) => void;
		onCreateCollection: () => void;
		onDeleteCollection: (id: string) => void;
	} = $props();
</script>

<aside class="space-y-4 rounded-lg border p-4 shadow-sm" style="background-color: var(--bg-card); border-color: var(--border-subtle);">
	<div class="flex items-center justify-between">
		<h2 class="text-sm font-bold" style="color: var(--text-primary);">Collections</h2>
		<span class="font-mono text-xs" style="color: var(--text-muted);">{collections.length}</span>
	</div>

	<div class="space-y-1.5 text-xs">
		<button
			type="button"
			onclick={() => onSelectBucket('recent')}
			class="flex w-full items-center justify-between rounded-md border px-3 py-2 font-semibold cursor-pointer"
			style={activeBucket === 'recent' ? 'background-color: var(--accent-brand); border-color: var(--accent-brand); color: #FFFDF8;' : 'background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);'}
		>
			<span class="inline-flex items-center gap-1.5"><Clock class="h-3.5 w-3.5" aria-hidden="true" /><span>Recent (Auto-Saved)</span></span>
			<span class="font-mono text-[11px]">{recentCount}</span>
		</button>

		<button
			type="button"
			onclick={() => onSelectBucket('all')}
			class="flex w-full items-center justify-between rounded-md border px-3 py-2 font-semibold cursor-pointer"
			style={activeBucket === 'all' ? 'background-color: var(--accent-brand); border-color: var(--accent-brand); color: #FFFDF8;' : 'background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);'}
		>
			<span class="inline-flex items-center gap-1.5"><Layers class="h-3.5 w-3.5" aria-hidden="true" /><span>All Saved PGNs</span></span>
			<span class="font-mono text-[11px]">{studies.length}</span>
		</button>

		{#each collections as col (col.id)}
			{@const count = studies.filter((s) => s.collectionIds.includes(col.id)).length}
			<div class="flex items-center gap-1">
				<button
					type="button"
					onclick={() => onSelectBucket(col.id)}
					class="flex flex-1 items-center justify-between rounded-md border px-3 py-2 text-left font-medium cursor-pointer"
					style={activeBucket === col.id ? 'background-color: var(--accent-brand); border-color: var(--accent-brand); color: #FFFDF8;' : 'background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);'}
				>
					<span class="truncate">{col.name}</span>
					<span class="font-mono text-[11px]">{count}</span>
				</button>
				<button
					type="button"
					onclick={() => onDeleteCollection(col.id)}
					aria-label={`Delete ${col.name}`}
					class="rounded-md border p-2 text-[var(--text-muted)] hover:text-red-700 cursor-pointer"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle);"
				>
					<Trash2 class="h-3.5 w-3.5" aria-hidden="true" />
				</button>
			</div>
		{/each}
	</div>

	<form onsubmit={(e) => { e.preventDefault(); onCreateCollection(); }} class="flex gap-1.5 border-t pt-3" style="border-color: var(--border-subtle);">
		<input
			type="text"
			bind:value={newCollectionName}
			placeholder="New collection name..."
			class="min-w-0 flex-1 rounded-md border px-2.5 py-1.5 text-xs"
			style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
		/>
		<button type="submit" aria-label="Create collection" class="bv-btn rounded-md px-2.5 py-1.5 text-xs font-semibold text-[#FFFDF8] cursor-pointer" style="background-color: var(--accent-action);">
			<FolderPlus class="h-3.5 w-3.5" aria-hidden="true" />
		</button>
	</form>
	{#if errorMessage}<p class="text-xs text-red-700">{errorMessage}</p>{/if}
	{#if statusMessage}<p class="text-xs" style="color: var(--accent-action);">{statusMessage}</p>{/if}
</aside>
