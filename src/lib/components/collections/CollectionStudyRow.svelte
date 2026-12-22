<script lang="ts">
	import { Copy, Download, Trash2 } from '@lucide/svelte';
	import { STARTING_FEN } from '$lib/chess/types';
	import StaticMiniBoard from '$lib/components/landing/StaticMiniBoard.svelte';
	import type { SavedStudySummary, StudyFolderItem } from '$lib/types/studies';

	let {
		study,
		collections,
		busyId,
		onToggleCollection,
		onDuplicate,
		onDelete,
		onExport
	}: {
		study: SavedStudySummary;
		collections: StudyFolderItem[];
		busyId: string | null;
		onToggleCollection: (study: SavedStudySummary, colId: string) => void;
		onDuplicate: (id: string) => void;
		onDelete: (id: string) => void;
		onExport: (study: SavedStudySummary) => void;
	} = $props();

	let isBusy = $derived(busyId === study.id);
</script>

<article
	class="bv-card-lift space-y-2.5 rounded-md border p-3.5"
	style="background-color: var(--bg-elevated); border-color: var(--border-subtle);"
>
	<div class="flex flex-wrap items-start justify-between gap-3">
		<div class="flex min-w-0 flex-1 items-start gap-3">
			<a
				href={`/analysis?study=${encodeURIComponent(study.id)}`}
				class="block h-16 w-16 shrink-0 overflow-hidden rounded-md"
				aria-label={`Open ${study.title}`}
			>
				<StaticMiniBoard fen={study.previewFen || STARTING_FEN} />
			</a>

			<div class="min-w-0 flex-1 space-y-1">
				<div class="flex flex-wrap items-center gap-2">
					<a
						href={`/analysis?study=${encodeURIComponent(study.id)}`}
						class="truncate text-sm font-bold hover:underline"
						style="color: var(--text-primary);"
					>
						{study.title}
					</a>
					{#if study.eco}
						<span
							class="rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-semibold"
							style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--accent-brand);"
						>
							{study.eco}
						</span>
					{/if}
				</div>

				{#if study.players}
					<p class="truncate text-xs font-medium" style="color: var(--text-primary);">
						{study.players}
					</p>
				{/if}

				<p class="text-[11px]" style="color: var(--text-muted);">
					{study.chapterCount} {study.chapterCount === 1 ? 'chapter' : 'chapters'} · Updated {study.updatedAt.slice(0, 10)}
				</p>
			</div>
		</div>

		<div class="flex flex-wrap items-center gap-1.5 text-xs">
			<a
				href={`/analysis?study=${encodeURIComponent(study.id)}`}
				class="bv-btn rounded-md bg-[#185A3F] px-2.5 py-1 font-semibold text-[#FFFDF8] hover:bg-[#1F6E4E]"
			>
				Open
			</a>
			<button
				type="button"
				disabled={isBusy}
				onclick={() => onExport(study)}
				title="Export PGN"
				aria-label={`Export ${study.title} as PGN`}
				class="bv-btn inline-flex items-center gap-1 rounded-md border px-2 py-1 font-medium cursor-pointer"
				style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
			>
				<Download class="h-3 w-3" aria-hidden="true" /><span>PGN</span>
			</button>
			<button
				type="button"
				disabled={isBusy}
				onclick={() => onDuplicate(study.id)}
				aria-label={`Duplicate ${study.title}`}
				class="bv-btn inline-flex items-center gap-1 rounded-md border px-2 py-1 font-medium cursor-pointer"
				style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
			>
				<Copy class="h-3 w-3" aria-hidden="true" /><span>Duplicate</span>
			</button>
			<button
				type="button"
				disabled={isBusy}
				onclick={() => onDelete(study.id)}
				aria-label={`Delete ${study.title}`}
				class="bv-btn rounded-md border p-1.5 text-[var(--text-muted)] hover:text-red-700 cursor-pointer"
				style="background-color: var(--bg-card); border-color: var(--border-subtle);"
			>
				<Trash2 class="h-3.5 w-3.5" aria-hidden="true" />
			</button>
		</div>
	</div>

	{#if collections.length > 0}
		<div class="flex flex-wrap items-center gap-1.5 border-t pt-2 text-[11px]" style="border-color: var(--border-subtle);">
			<span style="color: var(--text-muted);">Collections:</span>
			{#each collections as col (col.id)}
				{@const member = study.collectionIds.includes(col.id)}
				<button
					type="button"
					disabled={isBusy}
					onclick={() => onToggleCollection(study, col.id)}
					class="rounded-md border px-2 py-0.5 font-medium cursor-pointer"
					style={member
						? 'background-color: var(--accent-brand); border-color: var(--accent-brand); color: #FFFDF8;'
						: 'background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-muted);'}
				>
					{member ? '✓ ' : '+ '}{col.name}
				</button>
			{/each}
		</div>
	{/if}
</article>
