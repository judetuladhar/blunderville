<script lang="ts">
	import { ArrowDown, ArrowUp, BookOpen, Copy, Download, Plus, Trash2 } from '@lucide/svelte';
	import type { SavedStudyDetail, StudyFolderItem } from '$lib/types/studies';

	let {
		study,
		folders,
		activeChapterId,
		onUpdateMeta,
		onExportPgn,
		onSelectChapter,
		onAddChapter,
		onRenameChapter,
		onMoveChapter,
		onDuplicateChapter,
		onDeleteChapter
	}: {
		study: SavedStudyDetail;
		folders: StudyFolderItem[];
		activeChapterId: string;
		onUpdateMeta: (patch: { title?: string; description?: string; folderId?: string | null }) => void;
		onExportPgn: () => void;
		onSelectChapter: (id: string) => void;
		onAddChapter: (title: string, mode: 'blank' | 'fen' | 'pgn', payload?: string) => void;
		onRenameChapter: (id: string, title: string) => void;
		onMoveChapter: (id: string, dir: -1 | 1) => void;
		onDuplicateChapter: (id: string) => void;
		onDeleteChapter: (id: string) => void;
	} = $props();

	let addOpen = $state(false);
	let newTitle = $state('');
	let newMode = $state<'blank' | 'fen' | 'pgn'>('blank');
	let newPayload = $state('');
	let editingChapterId = $state<string | null>(null);
	let renameDraft = $state('');

	function handleCreate(event: SubmitEvent): void {
		event.preventDefault();
		const title = newTitle.trim() || `Chapter ${study.chapters.length + 1}`;
		onAddChapter(title, newMode, newPayload.trim() || undefined);
		newTitle = '';
		newPayload = '';
		newMode = 'blank';
		addOpen = false;
	}

	function commitRename(id: string): void {
		const trimmed = renameDraft.trim();
		if (trimmed) onRenameChapter(id, trimmed);
		editingChapterId = null;
	}
</script>

<div class="space-y-3 border-t pt-3" style="border-color: var(--border-subtle);">
	<div class="space-y-1.5">
		<div class="flex items-center justify-between gap-2">
			<label for="study-title-input" class="block text-[11px] font-bold uppercase tracking-wide" style="color: var(--text-muted);">
				Active Saved PGN
			</label>
			<button
				type="button"
				onclick={onExportPgn}
				class="bv-btn inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium cursor-pointer"
				style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
			>
				<Download class="h-3 w-3" aria-hidden="true" />
				<span>Export .pgn</span>
			</button>
		</div>
		<input
			id="study-title-input"
			type="text"
			value={study.title}
			maxlength="120"
			oninput={(e) => onUpdateMeta({ title: e.currentTarget.value })}
			class="w-full rounded-md border px-2.5 py-1.5 text-xs font-semibold"
			style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
		/>
		<div class="flex items-center gap-2">
			<label for="study-folder-select" class="text-[11px]" style="color: var(--text-muted);">Collection:</label>
			<select
				id="study-folder-select"
				value={study.folderId ?? ''}
				onchange={(e) => onUpdateMeta({ folderId: e.currentTarget.value || null })}
				class="min-w-0 flex-1 rounded-md border px-2 py-1 text-xs"
				style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
			>
				<option value="">Unfiled</option>
				{#each folders as folder (folder.id)}
					<option value={folder.id}>{folder.name}</option>
				{/each}
			</select>
		</div>
	</div>

	<div class="space-y-2">
		<div class="flex items-center justify-between gap-2">
			<span class="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide" style="color: var(--text-muted);">
				<BookOpen class="h-3.5 w-3.5" aria-hidden="true" />
				<span>Chapters ({study.chapters.length})</span>
			</span>
			<button
				type="button"
				onclick={() => (addOpen = !addOpen)}
				class="bv-btn inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold cursor-pointer"
				style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
			>
				<Plus class="h-3 w-3" aria-hidden="true" />
				<span>Add</span>
			</button>
		</div>

		{#if addOpen}
			<form
				onsubmit={handleCreate}
				class="space-y-2 rounded-md border p-2.5 text-xs"
				style="background-color: var(--bg-elevated); border-color: var(--border-subtle);"
			>
				<input
					type="text"
					bind:value={newTitle}
					placeholder={`Chapter ${study.chapters.length + 1}`}
					aria-label="New chapter title"
					class="w-full rounded-md border px-2 py-1 text-xs"
					style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
				/>
				<div class="grid grid-cols-3 gap-1">
					{#each [['blank', 'Blank'], ['fen', 'FEN'], ['pgn', 'PGN']] as [modeKey, label] (modeKey)}
						<button
							type="button"
							onclick={() => (newMode = modeKey as 'blank' | 'fen' | 'pgn')}
							class="rounded-md border px-2 py-1 text-[11px] font-medium cursor-pointer"
							style={newMode === modeKey
								? 'background-color: var(--accent-brand); border-color: var(--accent-brand); color: #FFFDF8;'
								: 'background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-muted);'}
						>
							{label}
						</button>
					{/each}
				</div>
				{#if newMode !== 'blank'}
					<textarea
						rows="2"
						bind:value={newPayload}
						placeholder={newMode === 'fen' ? 'Paste FEN...' : 'Paste PGN...'}
						class="w-full resize-none rounded-md border px-2 py-1 font-mono text-[11px]"
						style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
					></textarea>
				{/if}
				<button
					type="submit"
					class="bv-btn w-full rounded-md px-2.5 py-1 text-xs font-semibold text-[#FFFDF8] cursor-pointer"
					style="background-color: var(--accent-action);"
				>
					Create Chapter
				</button>
			</form>
		{/if}

		<div class="max-h-48 space-y-1 overflow-y-auto">
			{#each study.chapters as ch, idx (ch.id)}
				{@const isActive = ch.id === activeChapterId}
				<div
					class="flex items-center justify-between gap-1 rounded-md border px-2 py-1.5 text-xs"
					style={isActive
						? 'background-color: var(--accent-action); border-color: var(--accent-action); color: #FFFDF8;'
						: 'background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);'}
				>
					{#if editingChapterId === ch.id}
						<input
							type="text"
							bind:value={renameDraft}
							onblur={() => commitRename(ch.id)}
							onkeydown={(e) => {
								if (e.key === 'Enter') commitRename(ch.id);
								if (e.key === 'Escape') editingChapterId = null;
							}}
							class="min-w-0 flex-1 rounded-md border px-1.5 py-0.5 text-xs text-[#1E1B18]"
							style="background-color: #FFFDF8; border-color: var(--border-subtle);"
						/>
					{:else}
						<button
							type="button"
							onclick={() => onSelectChapter(ch.id)}
							ondblclick={() => {
								editingChapterId = ch.id;
								renameDraft = ch.title;
							}}
							class="min-w-0 flex-1 truncate text-left font-medium cursor-pointer"
						>
							{idx + 1}. {ch.title}
						</button>
					{/if}

					<div class="flex shrink-0 items-center gap-0.5">
						<button
							type="button"
							disabled={idx === 0}
							onclick={() => onMoveChapter(ch.id, -1)}
							aria-label="Move chapter up"
							class="rounded p-0.5 opacity-80 hover:opacity-100 disabled:opacity-30 cursor-pointer"
						>
							<ArrowUp class="h-3 w-3" aria-hidden="true" />
						</button>
						<button
							type="button"
							disabled={idx === study.chapters.length - 1}
							onclick={() => onMoveChapter(ch.id, 1)}
							aria-label="Move chapter down"
							class="rounded p-0.5 opacity-80 hover:opacity-100 disabled:opacity-30 cursor-pointer"
						>
							<ArrowDown class="h-3 w-3" aria-hidden="true" />
						</button>
						<button
							type="button"
							onclick={() => onDuplicateChapter(ch.id)}
							aria-label="Duplicate chapter"
							class="rounded p-0.5 opacity-80 hover:opacity-100 cursor-pointer"
						>
							<Copy class="h-3 w-3" aria-hidden="true" />
						</button>
						{#if study.chapters.length > 1}
							<button
								type="button"
								onclick={() => onDeleteChapter(ch.id)}
								aria-label="Delete chapter"
								class="rounded p-0.5 opacity-80 hover:opacity-100 cursor-pointer"
							>
								<Trash2 class="h-3 w-3" aria-hidden="true" />
							</button>
						{/if}
					</div>
				</div>
			{/each}
		</div>
	</div>
</div>
