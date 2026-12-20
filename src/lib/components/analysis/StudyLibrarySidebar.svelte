<script lang="ts">
	import { Folder, FolderPlus, Layers, Pencil, Plus, Search, Sparkles, Trash2 } from '@lucide/svelte';
	import type { SavedStudyDetail, SavedStudySummary, StudyFolderItem } from '$lib/types/studies';
	import StudyChaptersList from './StudyChaptersList.svelte';

	let {
		folders,
		studies,
		activeStudy,
		activeChapterId,
		onSelectScratchpad,
		onSaveScratchpadAsStudy,
		onExportPgn,
		onSelectStudy,
		onCreateStudy,
		onDeleteStudy,
		onCreateFolder,
		onRenameFolder,
		onDeleteFolder,
		onUpdateStudyMeta,
		onSelectChapter,
		onAddChapter,
		onRenameChapter,
		onMoveChapter,
		onDuplicateChapter,
		onDeleteChapter
	}: {
		folders: StudyFolderItem[];
		studies: SavedStudySummary[];
		activeStudy: SavedStudyDetail | null;
		activeChapterId: string;
		onSelectScratchpad: () => void;
		onSaveScratchpadAsStudy: (folderId?: string | null) => void;
		onExportPgn: () => void;
		onSelectStudy: (id: string) => void;
		onCreateStudy: (folderId?: string | null) => void;
		onDeleteStudy: (id: string) => void;
		onCreateFolder: (name: string) => void;
		onRenameFolder: (id: string, name: string) => void;
		onDeleteFolder: (id: string) => void;
		onUpdateStudyMeta: (patch: { title?: string; description?: string; folderId?: string | null }) => void;
		onSelectChapter: (id: string) => void;
		onAddChapter: (title: string, mode: 'blank' | 'fen' | 'pgn', payload?: string) => void;
		onRenameChapter: (id: string, title: string) => void;
		onMoveChapter: (id: string, dir: -1 | 1) => void;
		onDuplicateChapter: (id: string) => void;
		onDeleteChapter: (id: string) => void;
	} = $props();

	let searchQuery = $state('');
	let scratchpadCollectionId = $state('');
	let newFolderOpen = $state(false);
	let newFolderName = $state('');
	let renamingFolderId = $state<string | null>(null);
	let renameFolderDraft = $state('');

	let filteredStudies = $derived.by(() => {
		const q = searchQuery.trim().toLowerCase();
		if (!q) return studies;
		return studies.filter(
			(s) => s.title.toLowerCase().includes(q) || s.description.toLowerCase().includes(q)
		);
	});

	let unfiledStudies = $derived(filteredStudies.filter((s) => !s.folderId));

	function submitFolder(event: SubmitEvent): void {
		event.preventDefault();
		const trimmed = newFolderName.trim();
		if (!trimmed) return;
		onCreateFolder(trimmed);
		newFolderName = '';
		newFolderOpen = false;
	}

	function commitFolderRename(id: string): void {
		const trimmed = renameFolderDraft.trim();
		if (trimmed) onRenameFolder(id, trimmed);
		renamingFolderId = null;
	}
</script>

<aside
	data-tour="analysis-library"
	class="flex min-w-0 flex-col gap-3 rounded-lg border p-4 shadow-sm"
	style="background-color: var(--bg-card); border-color: var(--border-subtle);"
>
	<div class="space-y-1.5">
		<button
			type="button"
			onclick={onSelectScratchpad}
			title="Temporary unsaved board"
			class="bv-btn flex w-full items-center justify-between gap-2 rounded-md border px-3 py-2 text-left text-xs font-semibold cursor-pointer"
			style={activeStudy === null
				? 'background-color: var(--accent-action); border-color: var(--accent-action); color: #FFFDF8;'
				: 'background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);'}
		>
			<span class="inline-flex items-center gap-1.5">
				<Sparkles class="h-3.5 w-3.5" aria-hidden="true" />
				<span>New Analysis Board</span>
			</span>
			<span class="text-[11px] opacity-85">Unsaved</span>
		</button>

		{#if activeStudy === null}
			<div class="flex items-center gap-1.5">
				<select
					bind:value={scratchpadCollectionId}
					aria-label="Target collection for scratchpad PGN"
					class="min-w-0 flex-1 rounded-md border px-2 py-1.5 text-xs"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
				>
					<option value="">Unfiled</option>
					{#each folders as folder (folder.id)}
						<option value={folder.id}>{folder.name}</option>
					{/each}
				</select>
				<button
					type="button"
					onclick={() => onSaveScratchpadAsStudy(scratchpadCollectionId || null)}
					class="bv-btn shrink-0 rounded-md border px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
					style="background-color: var(--bg-elevated); border-color: var(--accent-brand); color: var(--accent-brand);"
				>
					Save PGN
				</button>
			</div>
		{/if}
	</div>

	<div class="space-y-2 border-t pt-3" style="border-color: var(--border-subtle);">
		<div class="flex items-center justify-between gap-1">
			<span class="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide" style="color: var(--text-muted);">
				<Layers class="h-3.5 w-3.5" aria-hidden="true" />
				<span>Saved PGNs ({studies.length})</span>
			</span>
			<div class="flex items-center gap-1">
				<button
					type="button"
					onclick={() => (newFolderOpen = !newFolderOpen)}
					aria-label="New collection"
					class="bv-btn inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium cursor-pointer"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
				>
					<FolderPlus class="h-3 w-3" aria-hidden="true" />
					<span>Collection</span>
				</button>
				<button
					type="button"
					onclick={() => onCreateStudy(null)}
					aria-label="New saved PGN"
					class="bv-btn inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium cursor-pointer"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
				>
					<Plus class="h-3 w-3" aria-hidden="true" />
					<span>New PGN</span>
				</button>
			</div>
		</div>

		{#if newFolderOpen}
			<form onsubmit={submitFolder} class="flex gap-1.5">
				<input
					type="text"
					bind:value={newFolderName}
					maxlength="80"
					placeholder="Collection name..."
					aria-label="New collection name"
					class="min-w-0 flex-1 rounded-md border px-2 py-1 text-xs"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
				/>
				<button
					type="submit"
					class="bv-btn rounded-md px-2.5 py-1 text-xs font-semibold text-[#FFFDF8] cursor-pointer"
					style="background-color: var(--accent-action);"
				>
					Add
				</button>
			</form>
		{/if}

		<div class="relative">
			<Search
				class="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2"
				style="color: var(--text-muted);"
				aria-hidden="true"
			/>
			<input
				type="search"
				bind:value={searchQuery}
				placeholder="Filter saved PGNs..."
				aria-label="Filter saved PGNs"
				class="w-full rounded-md border py-1 pl-8 pr-2.5 text-xs"
				style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
			/>
		</div>

		<div class="max-h-56 space-y-2 overflow-y-auto pr-0.5">
			{#each folders as folder (folder.id)}
				{@const folderStudies = filteredStudies.filter((s) => s.folderId === folder.id)}
				<div
					class="rounded-md border p-2 text-xs"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle);"
				>
					<div class="flex items-center justify-between gap-1">
						{#if renamingFolderId === folder.id}
							<input
								type="text"
								bind:value={renameFolderDraft}
								onblur={() => commitFolderRename(folder.id)}
								onkeydown={(e) => {
									if (e.key === 'Enter') commitFolderRename(folder.id);
									if (e.key === 'Escape') renamingFolderId = null;
								}}
								class="min-w-0 flex-1 rounded-md border px-1.5 py-0.5 text-xs"
								style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
							/>
						{:else}
							<span class="flex min-w-0 items-center gap-1.5 font-semibold" style="color: var(--text-primary);">
								<Folder class="h-3.5 w-3.5 shrink-0" style="color: var(--accent-brand);" aria-hidden="true" />
								<span class="truncate">{folder.name}</span>
							</span>
						{/if}
						<div class="flex shrink-0 items-center gap-0.5">
							<button
								type="button"
								onclick={() => {
									renamingFolderId = folder.id;
									renameFolderDraft = folder.name;
								}}
								aria-label={`Rename folder ${folder.name}`}
								class="rounded p-1 opacity-75 hover:opacity-100 cursor-pointer"
								style="color: var(--text-muted);"
							>
								<Pencil class="h-3 w-3" aria-hidden="true" />
							</button>
							<button
								type="button"
								onclick={() => onDeleteFolder(folder.id)}
								aria-label={`Delete folder ${folder.name}`}
								class="rounded p-1 opacity-75 hover:opacity-100 cursor-pointer"
								style="color: var(--text-muted);"
							>
								<Trash2 class="h-3 w-3" aria-hidden="true" />
							</button>
						</div>
					</div>

					{#if folderStudies.length > 0}
						<div class="mt-1.5 space-y-1">
							{#each folderStudies as study (study.id)}
								{@render studyRow(study)}
							{/each}
						</div>
					{/if}
				</div>
			{/each}

			{#if unfiledStudies.length > 0}
				<div class="space-y-1">
					<p class="px-1 text-[11px] font-semibold uppercase" style="color: var(--text-muted);">
						Unfiled
					</p>
					{#each unfiledStudies as study (study.id)}
						{@render studyRow(study)}
					{/each}
				</div>
			{/if}

			{#if studies.length === 0}
				<p class="px-1 py-2 text-xs" style="color: var(--text-muted);">
					No saved PGNs yet. Save your scratchpad or clone a classroom.
				</p>
			{/if}
		</div>
	</div>

	{#if activeStudy}
		<StudyChaptersList
			study={activeStudy}
			{folders}
			{activeChapterId}
			onUpdateMeta={onUpdateStudyMeta}
			{onExportPgn}
			{onSelectChapter}
			{onAddChapter}
			{onRenameChapter}
			{onMoveChapter}
			{onDuplicateChapter}
			{onDeleteChapter}
		/>
	{/if}
</aside>

{#snippet studyRow(study: SavedStudySummary)}
	{@const isCurrent = activeStudy?.id === study.id}
	<div
		class="flex items-center justify-between gap-1 rounded-md border px-2 py-1.5 text-xs"
		style={isCurrent
			? 'background-color: var(--accent-brand); border-color: var(--accent-brand); color: #FFFDF8;'
			: 'background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);'}
	>
		<button
			type="button"
			onclick={() => onSelectStudy(study.id)}
			class="min-w-0 flex-1 text-left cursor-pointer"
		>
			<div class="flex items-center gap-1.5">
				<span class="truncate font-medium">{study.title}</span>
				{#if study.sourceClassroomId}
					<span class="shrink-0 rounded border px-1 py-0 text-[9px] uppercase opacity-85">
						Cloned
					</span>
				{/if}
			</div>
			<span class="text-[10px] opacity-80">{study.chapterCount} ch</span>
		</button>
		<button
			type="button"
			onclick={() => onDeleteStudy(study.id)}
			aria-label={`Delete study ${study.title}`}
			class="shrink-0 rounded p-1 opacity-75 hover:opacity-100 cursor-pointer"
		>
			<Trash2 class="h-3 w-3" aria-hidden="true" />
		</button>
	</div>
{/snippet}
