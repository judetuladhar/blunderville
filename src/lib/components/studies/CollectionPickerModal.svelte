<script lang="ts">
	import { FolderOpen, X } from '@lucide/svelte';
	import { exportPgn } from '$lib/chess/pgn';
	import type { SavedStudyDetail, SavedStudySummary, StudyFolderItem } from '$lib/types/studies';

	let {
		open,
		onClose,
		onImportChapter
	}: {
		open: boolean;
		onClose: () => void;
		onImportChapter: (title: string, pgn: string) => void;
	} = $props();

	let loading = $state(false);
	let collections = $state<StudyFolderItem[]>([]);
	let studies = $state<SavedStudySummary[]>([]);
	let activeBucket = $state<'recent' | 'all' | string>('all');
	let errorMessage = $state('');

	$effect(() => {
		if (!open) return;
		loading = true;
		errorMessage = '';
		void fetch('/api/studies')
			.then(async (res) => {
				if (!res.ok) throw new Error('Could not load collections.');
				const payload = (await res.json()) as {
					collections: StudyFolderItem[];
					studies: SavedStudySummary[];
				};
				collections = payload.collections;
				studies = payload.studies;
			})
			.catch((err: unknown) => {
				errorMessage = err instanceof Error ? err.message : 'Failed to load collections.';
			})
			.finally(() => {
				loading = false;
			});
	});

	let visibleStudies = $derived.by(() => {
		if (activeBucket === 'recent') return studies.filter((s) => s.isRecent && s.collectionIds.length === 0);
		if (activeBucket === 'all') return studies;
		return studies.filter((s) => s.collectionIds.includes(activeBucket));
	});

	async function pickStudy(summary: SavedStudySummary): Promise<void> {
		loading = true;
		try {
			const res = await fetch(`/api/studies/${encodeURIComponent(summary.id)}`);
			if (!res.ok) throw new Error('Could not load PGN.');
			const payload = (await res.json()) as { study: SavedStudyDetail };
			const firstChapter = payload.study.chapters[0];
			const pgn = firstChapter ? exportPgn(firstChapter.moveTree) : '';
			onImportChapter(payload.study.title, pgn);
			onClose();
		} catch (err) {
			errorMessage = err instanceof Error ? err.message : 'Failed to import PGN.';
		} finally {
			loading = false;
		}
	}
</script>

{#if open}
	<div class="fixed inset-0 z-50 flex items-center justify-center p-4">
		<button
			type="button"
			aria-label="Close collections modal"
			onclick={onClose}
			class="bv-backdrop-in fixed inset-0 bg-black/50 cursor-default"
		></button>
		<div
			role="dialog"
			aria-modal="true"
			aria-label="Import from Collections"
			tabindex="-1"
			onkeydown={(e) => e.key === 'Escape' && onClose()}
			class="bv-modal-in relative z-10 flex max-h-[80vh] w-full max-w-lg flex-col rounded-lg border p-4 shadow-xl"
			style="background-color: var(--bg-card); border-color: var(--border-subtle);"
		>
			<div class="flex items-center justify-between border-b pb-3" style="border-color: var(--border-subtle);">
				<div class="flex items-center gap-2">
					<FolderOpen class="h-4 w-4" style="color: var(--accent-brand);" aria-hidden="true" />
					<h2 class="text-sm font-bold" style="color: var(--text-primary);">Import from Collections</h2>
				</div>
				<button type="button" onclick={onClose} aria-label="Close" class="rounded-md p-1 cursor-pointer" style="color: var(--text-muted);">
					<X class="h-4 w-4" aria-hidden="true" />
				</button>
			</div>

			<div class="mt-3 flex flex-wrap gap-1.5 text-xs">
				<button type="button" onclick={() => (activeBucket = 'all')} class="rounded-md border px-2.5 py-1 font-semibold cursor-pointer" style={activeBucket === 'all' ? 'background-color: var(--accent-brand); border-color: var(--accent-brand); color: #FFFDF8;' : 'background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);'}>All</button>
				<button type="button" onclick={() => (activeBucket = 'recent')} class="rounded-md border px-2.5 py-1 font-semibold cursor-pointer" style={activeBucket === 'recent' ? 'background-color: var(--accent-brand); border-color: var(--accent-brand); color: #FFFDF8;' : 'background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);'}>Recent</button>
				{#each collections as col (col.id)}
					<button type="button" onclick={() => (activeBucket = col.id)} class="rounded-md border px-2.5 py-1 font-medium cursor-pointer" style={activeBucket === col.id ? 'background-color: var(--accent-brand); border-color: var(--accent-brand); color: #FFFDF8;' : 'background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);'}>{col.name}</button>
				{/each}
			</div>

			<div class="mt-3 flex-1 space-y-2 overflow-y-auto">
				{#if errorMessage}
					<p class="text-xs text-red-700">{errorMessage}</p>
				{:else if loading && studies.length === 0}
					<p class="py-6 text-center text-xs" style="color: var(--text-muted);">Loading collections...</p>
				{:else if visibleStudies.length === 0}
					<p class="py-6 text-center text-xs" style="color: var(--text-muted);">No saved PGNs found.</p>
				{:else}
					{#each visibleStudies as item (item.id)}
						<button
							type="button"
							disabled={loading}
							onclick={() => void pickStudy(item)}
							class="flex w-full items-center justify-between gap-2 rounded-md border px-3 py-2 text-left text-xs hover:border-[var(--accent-brand)] cursor-pointer"
							style="background-color: var(--bg-elevated); border-color: var(--border-subtle);"
						>
							<span class="truncate font-semibold" style="color: var(--text-primary);">{item.title}</span>
							<span class="shrink-0 text-[11px]" style="color: var(--accent-action);">Import</span>
						</button>
					{/each}
				{/if}
			</div>
		</div>
	</div>
{/if}
