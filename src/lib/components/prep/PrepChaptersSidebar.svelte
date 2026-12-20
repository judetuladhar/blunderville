<script lang="ts">
	import { ArrowDown, ArrowUp, CopyPlus, ExternalLink, FolderOpen, Plus, Trash2 } from '@lucide/svelte';
	import CollectionPickerModal from '$lib/components/studies/CollectionPickerModal.svelte';
	import type { ManagedStudentItem } from '$lib/server/dashboard/queries';
	import type { PrepChapterClientModel } from '$lib/server/prep/service';

	let {
		title,
		description,
		chapters,
		activeChapterId,
		managedStudents,
		onTitleChange,
		onDescriptionChange,
		onSelectChapter,
		onRenameChapter,
		onMoveChapter,
		onDuplicateChapter,
		onDeleteChapter,
		onAddChapter
	}: {
		title: string;
		description: string;
		chapters: PrepChapterClientModel[];
		activeChapterId: string;
		managedStudents: ManagedStudentItem[];
		onTitleChange: (val: string) => void;
		onDescriptionChange: (val: string) => void;
		onSelectChapter: (id: string) => void;
		onRenameChapter: (id: string, nextTitle: string) => void;
		onMoveChapter: (id: string, direction: -1 | 1) => void;
		onDuplicateChapter: (id: string) => void;
		onDeleteChapter: (id: string) => void;
		onAddChapter: (mode: 'blank' | 'fen' | 'pgn', rawInput: string, chapterTitle: string) => void;
	} = $props();

	let showAddForm = $state(false);
	let pickerOpen = $state(false);
	let addMode = $state<'blank' | 'fen' | 'pgn'>('blank');
	let newTitle = $state('');
	let newSource = $state('');
	let selectedStudentId = $state('');

	$effect(() => {
		if (!selectedStudentId && managedStudents.length > 0) {
			selectedStudentId = managedStudents[0].id;
		}
	});

	let selectedStudent = $derived(managedStudents.find((s) => s.id === selectedStudentId) ?? null);

	function submitAdd(event: SubmitEvent): void {
		event.preventDefault();
		onAddChapter(addMode, newSource, newTitle);
		newTitle = '';
		newSource = '';
		showAddForm = false;
	}
</script>

<aside
	data-tour="prep-chapters"
	class="min-w-0 space-y-4 rounded-lg border p-4 shadow-sm"
	style="background-color: var(--bg-card); border-color: var(--border-subtle);"
	aria-label="Classroom and chapter controls"
>
	<div class="space-y-2.5">
		<div>
			<label for="prep-title" class="block text-xs font-semibold uppercase tracking-wide" style="color: var(--text-muted);">
				Classroom Title
			</label>
			<input
				id="prep-title"
				type="text"
				maxlength="120"
				value={title}
				oninput={(e) => onTitleChange((e.currentTarget as HTMLInputElement).value)}
				class="mt-1 w-full rounded-md border px-2.5 py-1.5 text-sm font-semibold"
				style="background-color: var(--bg-canvas); border-color: var(--border-subtle); color: var(--text-primary);"
			/>
		</div>
		<div>
			<label for="prep-desc" class="block text-xs font-medium" style="color: var(--text-muted);">
				Description
			</label>
			<textarea
				id="prep-desc"
				rows="2"
				maxlength="500"
				value={description}
				oninput={(e) => onDescriptionChange((e.currentTarget as HTMLTextAreaElement).value)}
				placeholder="Lesson goals or key themes..."
				class="mt-1 w-full rounded-md border px-2.5 py-1.5 text-xs"
				style="background-color: var(--bg-canvas); border-color: var(--border-subtle); color: var(--text-primary);"
			></textarea>
		</div>
	</div>

	<div class="border-t pt-3" style="border-color: var(--border-subtle);">
		<div class="flex items-center justify-between gap-2">
			<h2 class="text-xs font-semibold uppercase tracking-wide" style="color: var(--text-muted);">
				Chapters ({chapters.length})
			</h2>
			<div class="flex items-center gap-1">
				<button
					type="button"
					onclick={() => (pickerOpen = true)}
					class="bv-btn inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-medium cursor-pointer"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--accent-brand);"
				>
					<FolderOpen class="h-3.5 w-3.5" aria-hidden="true" />
					<span>Collections</span>
				</button>
				<button
					type="button"
					onclick={() => (showAddForm = !showAddForm)}
					class="bv-btn inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-medium cursor-pointer"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--accent-action);"
				>
					<Plus class="h-3.5 w-3.5" aria-hidden="true" />
					<span>Add</span>
				</button>
			</div>
		</div>

		{#if showAddForm}
			<form onsubmit={submitAdd} class="mt-2.5 space-y-2 rounded-md border p-2.5" style="background-color: var(--bg-canvas); border-color: var(--border-subtle);">
				<div class="grid grid-cols-3 gap-1 text-[11px]">
					{#each ['blank', 'fen', 'pgn'] as m (m)}
						<button
							type="button"
							onclick={() => (addMode = m as 'blank' | 'fen' | 'pgn')}
							class="rounded-md border py-1 font-medium uppercase cursor-pointer"
							style={addMode === m
								? 'background-color: var(--accent-action); border-color: var(--accent-action); color: #FFFDF8;'
								: 'background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);'}
						>
							{m}
						</button>
					{/each}
				</div>
				<input
					type="text"
					bind:value={newTitle}
					placeholder={`Chapter ${chapters.length + 1} title`}
					class="w-full rounded-md border px-2 py-1 text-xs"
					style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
				/>
				{#if addMode !== 'blank'}
					<textarea
						rows="2"
						bind:value={newSource}
						required
						placeholder={addMode === 'fen' ? 'Paste FEN string...' : 'Paste PGN moves...'}
						class="w-full rounded-md border px-2 py-1 font-mono text-[11px]"
						style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
					></textarea>
				{/if}
				<button type="submit" class="bv-btn w-full rounded-md py-1.5 text-xs font-semibold text-[#FFFDF8] cursor-pointer" style="background-color: var(--accent-action);">
					Create Chapter
				</button>
			</form>
		{/if}

		<ul class="mt-2.5 max-h-64 space-y-2 overflow-y-auto pr-0.5">
			{#each chapters as ch, idx (ch.id)}
				{@const isActive = ch.id === activeChapterId}
				<li
					class="rounded-md border p-2"
					style={isActive
						? 'background-color: var(--bg-elevated); border-color: var(--accent-brand);'
						: 'background-color: var(--bg-canvas); border-color: var(--border-subtle);'}
				>
					<div class="flex items-center gap-1.5">
						<button
							type="button"
							onclick={() => onSelectChapter(ch.id)}
							class="min-w-0 flex-1 text-left text-xs font-semibold break-words cursor-pointer"
							style="color: var(--text-primary);"
						>
							{idx + 1}. {ch.title}
						</button>
					</div>

					{#if isActive}
						<input
							type="text"
							value={ch.title}
							oninput={(e) => onRenameChapter(ch.id, (e.currentTarget as HTMLInputElement).value)}
							aria-label="Rename active chapter"
							class="mt-1.5 w-full rounded-md border px-2 py-1 text-xs"
							style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
						/>
						<div class="mt-1.5 flex items-center justify-end gap-1">
							<button type="button" disabled={idx === 0} onclick={() => onMoveChapter(ch.id, -1)} aria-label="Move chapter up" class="bv-btn rounded-md border p-1 disabled:opacity-40 cursor-pointer" style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"><ArrowUp class="h-3 w-3" aria-hidden="true" /></button>
							<button type="button" disabled={idx === chapters.length - 1} onclick={() => onMoveChapter(ch.id, 1)} aria-label="Move chapter down" class="bv-btn rounded-md border p-1 disabled:opacity-40 cursor-pointer" style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"><ArrowDown class="h-3 w-3" aria-hidden="true" /></button>
							<button type="button" onclick={() => onDuplicateChapter(ch.id)} aria-label="Duplicate chapter" class="bv-btn rounded-md border p-1 cursor-pointer" style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"><CopyPlus class="h-3 w-3" aria-hidden="true" /></button>
							<button type="button" disabled={chapters.length <= 1} onclick={() => onDeleteChapter(ch.id)} aria-label="Delete chapter" class="bv-btn rounded-md border p-1 disabled:opacity-40 cursor-pointer" style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"><Trash2 class="h-3 w-3" aria-hidden="true" /></button>
						</div>
					{/if}
				</li>
			{/each}
		</ul>
	</div>

	<div class="border-t pt-3" style="border-color: var(--border-subtle);">
		<label for="prep-student-jump" class="block text-xs font-semibold uppercase tracking-wide" style="color: var(--text-muted);">
			Student Quick-Jump
		</label>
		{#if managedStudents.length > 0}
			<select
				id="prep-student-jump"
				bind:value={selectedStudentId}
				class="mt-1.5 w-full rounded-md border px-2 py-1.5 text-xs"
				style="background-color: var(--bg-canvas); border-color: var(--border-subtle); color: var(--text-primary);"
			>
				{#each managedStudents as st (st.id)}
					<option value={st.id}>{st.displayName} (@{st.username})</option>
				{/each}
			</select>
			{#if selectedStudent}
				<div class="mt-2 flex flex-wrap gap-1.5">
					<a href="/profile" target="_blank" rel="noopener noreferrer" class="bv-btn inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px]" style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);">
						<span>Profile</span><ExternalLink class="h-3 w-3" aria-hidden="true" />
					</a>
					{#if selectedStudent.chesscomUsername}
						<a href={`https://www.chess.com/member/${encodeURIComponent(selectedStudent.chesscomUsername)}`} target="_blank" rel="noopener noreferrer" class="bv-btn inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px]" style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);">
							<span>Chess.com</span><ExternalLink class="h-3 w-3" aria-hidden="true" />
						</a>
					{/if}
					{#if selectedStudent.lichessUsername}
						<a href={`https://lichess.org/@/${encodeURIComponent(selectedStudent.lichessUsername)}`} target="_blank" rel="noopener noreferrer" class="bv-btn inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px]" style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);">
							<span>Lichess</span><ExternalLink class="h-3 w-3" aria-hidden="true" />
						</a>
					{/if}
					<a href="https://www.openingtree.com/" target="_blank" rel="noopener noreferrer" class="bv-btn inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px]" style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--accent-action);">
						<span>OpeningTree</span><ExternalLink class="h-3 w-3" aria-hidden="true" />
					</a>
				</div>
			{/if}
		{:else}
			<p class="mt-1 text-xs" style="color: var(--text-muted);">No students linked yet.</p>
		{/if}
	</div>
</aside>

<CollectionPickerModal
	open={pickerOpen}
	onClose={() => (pickerOpen = false)}
	onImportChapter={(chapTitle, pgn) => onAddChapter('pgn', pgn, chapTitle)}
/>
