<script lang="ts">
	import { BookOpen, ChevronDown, Download, FileText, FolderOpen, Plus, Save } from '@lucide/svelte';
	import type { SavedStudyDetail, SavedStudySummary } from '$lib/types/studies';

	let {
		activeStudy,
		activeChapterId,
		studies,
		isDirty,
		saving,
		saveMessage,
		onSelectChapter,
		onTitleChange,
		onSelectStudy,
		onNewBoard,
		onSaveStudy,
		onSaveToStudies,
		onExportPgn,
		onExportMarkdown
	}: {
		activeStudy: SavedStudyDetail | null;
		activeChapterId: string;
		studies: SavedStudySummary[];
		isDirty: boolean;
		saving: boolean;
		saveMessage: string;
		onSelectChapter: (chapterId: string) => void;
		onTitleChange: (title: string) => void;
		onSelectStudy: (studyId: string) => void;
		onNewBoard: () => void;
		onSaveStudy: () => void;
		onSaveToStudies: () => void;
		onExportPgn: () => void;
		onExportMarkdown: () => void;
	} = $props();

	let studiesOpen = $state(false);
	let exportOpen = $state(false);

	let statusText = $derived.by(() => {
		if (saving) return 'Saving...';
		if (!activeStudy) return 'Auto-saves to Recent';
		if (isDirty) return 'Unsaved changes';
		return saveMessage || 'Saved';
	});
</script>

<div
	class="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs shadow-sm"
	style="background-color: var(--bg-card); border-color: var(--border-subtle);"
>
	<div class="flex min-w-0 flex-1 flex-wrap items-center gap-2">
		{#if activeStudy}
			<input
				type="text"
				value={activeStudy.title}
				aria-label="Study title"
				onchange={(e) => onTitleChange((e.currentTarget as HTMLInputElement).value)}
				class="min-w-[160px] max-w-[260px] rounded-md border px-2.5 py-1 text-xs font-bold"
				style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
			/>
		{:else}
			<span class="px-1 text-sm font-bold" style="color: var(--text-primary);">Analysis board</span>
		{/if}

		<span class="text-[11px]" style="color: var(--text-muted);">{statusText}</span>

		{#if activeStudy && activeStudy.chapters.length > 1}
			<div class="flex flex-wrap items-center gap-1 border-l pl-2" style="border-color: var(--border-subtle);">
				{#each activeStudy.chapters as ch (ch.id)}
					<button
						type="button"
						onclick={() => onSelectChapter(ch.id)}
						class="rounded-md border px-2 py-1 text-[11px] font-medium cursor-pointer"
						style={ch.id === activeChapterId
							? 'background-color: var(--accent-action); border-color: var(--accent-action); color: #FFFDF8;'
							: 'background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);'}
					>
						{ch.title}
					</button>
				{/each}
			</div>
		{/if}
	</div>

	<div class="flex flex-wrap items-center gap-2">
		<div class="relative">
			<button
				type="button"
				onclick={() => {
					studiesOpen = !studiesOpen;
					exportOpen = false;
				}}
				aria-expanded={studiesOpen}
				class="bv-btn inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 font-semibold cursor-pointer"
				style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
			>
				<BookOpen class="h-3.5 w-3.5" aria-hidden="true" />
				<span>Studies</span>
				<ChevronDown class="h-3 w-3" aria-hidden="true" />
			</button>

			{#if studiesOpen}
				<div
					class="bv-popover-in absolute right-0 top-full z-40 mt-1.5 w-64 rounded-md border p-2 shadow-lg"
					style="background-color: var(--bg-card); border-color: var(--border-subtle);"
				>
					<div class="max-h-60 space-y-1 overflow-y-auto">
						{#if studies.length === 0}
							<p class="px-2 py-3 text-center text-[11px]" style="color: var(--text-muted);">No saved studies yet.</p>
						{:else}
							{#each studies.slice(0, 12) as st (st.id)}
								<button
									type="button"
									onclick={() => {
										studiesOpen = false;
										onSelectStudy(st.id);
									}}
									class="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left hover:bg-[var(--bg-elevated)] cursor-pointer"
									style={activeStudy?.id === st.id ? 'color: var(--accent-brand); font-weight: 700;' : 'color: var(--text-primary);'}
								>
									<span class="truncate">{st.title}</span>
									<span class="shrink-0 font-mono text-[10px]" style="color: var(--text-muted);">{st.chapterCount}ch</span>
								</button>
							{/each}
						{/if}
					</div>
					<div class="mt-1.5 border-t pt-1.5" style="border-color: var(--border-subtle);">
						<a
							href="/collections"
							class="flex items-center gap-1.5 rounded-md px-2 py-1.5 font-semibold hover:bg-[var(--bg-elevated)]"
							style="color: var(--accent-brand);"
						>
							<FolderOpen class="h-3.5 w-3.5" aria-hidden="true" />
							<span>All Collections &amp; Recent</span>
						</a>
					</div>
				</div>
			{/if}
		</div>

		<div class="relative">
			<button
				type="button"
				onclick={() => {
					exportOpen = !exportOpen;
					studiesOpen = false;
				}}
				aria-expanded={exportOpen}
				class="bv-btn inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 font-semibold cursor-pointer"
				style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
			>
				<Save class="h-3.5 w-3.5" aria-hidden="true" />
				<span>Save / Export</span>
				<ChevronDown class="h-3 w-3" aria-hidden="true" />
			</button>

			{#if exportOpen}
				<div
					class="bv-popover-in absolute right-0 top-full z-40 mt-1.5 w-52 space-y-1 rounded-md border p-1.5 shadow-lg"
					style="background-color: var(--bg-card); border-color: var(--border-subtle);"
				>
					<button
						type="button"
						disabled={saving}
						onclick={() => {
							exportOpen = false;
							if (activeStudy) onSaveStudy();
							else onSaveToStudies();
						}}
						class="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left font-medium hover:bg-[var(--bg-elevated)] cursor-pointer"
						style="color: var(--text-primary);"
					>
						<Save class="h-3.5 w-3.5" style="color: var(--accent-action);" aria-hidden="true" />
						<span>{activeStudy ? 'Save Study' : 'Save to Studies'}</span>
					</button>
					<button
						type="button"
						onclick={() => {
							exportOpen = false;
							onExportPgn();
						}}
						class="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left font-medium hover:bg-[var(--bg-elevated)] cursor-pointer"
						style="color: var(--text-primary);"
					>
						<Download class="h-3.5 w-3.5" aria-hidden="true" />
						<span>Export PGN</span>
					</button>
					<button
						type="button"
						onclick={() => {
							exportOpen = false;
							onExportMarkdown();
						}}
						class="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left font-medium hover:bg-[var(--bg-elevated)] cursor-pointer"
						style="color: var(--text-primary);"
					>
						<FileText class="h-3.5 w-3.5" aria-hidden="true" />
						<span>Export Notes (.md)</span>
					</button>
				</div>
			{/if}
		</div>

		<button
			type="button"
			onclick={() => {
				studiesOpen = false;
				exportOpen = false;
				onNewBoard();
			}}
			class="bv-btn inline-flex items-center gap-1 rounded-md bg-[#185A3F] px-3 py-1.5 font-semibold text-[#FFFDF8] hover:bg-[#1F6E4E] cursor-pointer"
		>
			<Plus class="h-3.5 w-3.5" aria-hidden="true" />
			<span>New board</span>
		</button>
	</div>
</div>
