<script lang="ts">
	import { ChevronDown, ChevronRight, Download, NotebookPen } from '@lucide/svelte';
	import { exportLessonMarkdownFile, exportPgnFile } from '$lib/chess/lessonExport';
	import type { MoveTreeState } from '$lib/chess/types';

	let {
		classroomId,
		actorId,
		joinCode,
		initialNote,
		isAuthenticated,
		moveTree,
		coachNotes = '',
		canExportPgn = false,
		includeCoachNotes = false
	}: {
		classroomId: string;
		actorId: string;
		joinCode: string;
		initialNote: string;
		isAuthenticated: boolean;
		moveTree?: MoveTreeState;
		coachNotes?: string;
		canExportPgn?: boolean;
		includeCoachNotes?: boolean;
	} = $props();

	let expanded = $state(true);
	let content = $state('');
	let saveStatus = $state<'idle' | 'saving' | 'saved' | 'error'>('idle');
	let hydratedKey = $state('');
	let syncTimer: ReturnType<typeof setTimeout> | null = null;

	function storageKey(): string {
		return `bv_note:${classroomId}:${actorId}`;
	}

	$effect(() => {
		const key = storageKey();
		if (hydratedKey === key) return;
		hydratedKey = key;

		let localDraft = '';
		if (typeof localStorage !== 'undefined') {
			localDraft = localStorage.getItem(key) ?? '';
		}
		content = localDraft.length > initialNote.length ? localDraft : initialNote;
	});

	function handleInput(value: string): void {
		content = value;
		if (typeof localStorage !== 'undefined') {
			localStorage.setItem(storageKey(), value);
		}
		if (!isAuthenticated) {
			saveStatus = 'saved';
			return;
		}
		saveStatus = 'saving';
		if (syncTimer !== null) {
			clearTimeout(syncTimer);
		}
		syncTimer = setTimeout(() => {
			void persistToServer(value);
		}, 800);
	}

	async function persistToServer(value: string): Promise<void> {
		try {
			const res = await fetch(`/api/rooms/${encodeURIComponent(joinCode)}/notes`, {
				method: 'PUT',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ contentMd: value })
			});
			saveStatus = res.ok ? 'saved' : 'error';
		} catch {
			saveStatus = 'error';
		}
	}

	function exportMarkdown(): void {
		const slug = (joinCode || classroomId || 'lesson').toLowerCase();
		if (moveTree && canExportPgn) {
			exportLessonMarkdownFile({
				title: moveTree.headers?.event || `Blunderville Lesson ${joinCode || ''}`.trim(),
				chapters: [{ title: moveTree.headers?.chapterName || 'Lesson Board', moveTree, coachNotes }],
				lessonNotes: content,
				includeCoachNotes,
				filenameBase: `${slug}-lesson-bundle`
			});
			return;
		}
		const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
		const url = URL.createObjectURL(blob);
		const anchor = document.createElement('a');
		anchor.href = url;
		anchor.download = `${slug}-lesson-notes.md`;
		anchor.click();
		URL.revokeObjectURL(url);
	}

	function handleExportPgn(): void {
		if (!moveTree || !canExportPgn) return;
		const slug = (joinCode || classroomId || 'lesson').toLowerCase();
		exportPgnFile(moveTree, slug);
	}
</script>

<div class="border-t pt-3" style="border-color: var(--border-subtle);">
	<div class="flex items-center justify-between gap-2">
		<button
			type="button"
			onclick={() => (expanded = !expanded)}
			class="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide cursor-pointer"
			style="color: var(--text-muted);"
		>
			{#if expanded}
				<ChevronDown class="h-3.5 w-3.5" aria-hidden="true" />
			{:else}
				<ChevronRight class="h-3.5 w-3.5" aria-hidden="true" />
			{/if}
			<NotebookPen class="h-3.5 w-3.5" aria-hidden="true" />
			<span>Lesson Notepad</span>
		</button>

		<div class="flex items-center gap-2">
			{#if saveStatus !== 'idle'}
				<span class="text-[11px]" style="color: var(--text-muted);">
					{#if saveStatus === 'saving'}
						Saving...
					{:else if saveStatus === 'saved'}
						Saved
					{:else}
						Local backup
					{/if}
				</span>
			{/if}
			{#if moveTree && canExportPgn}
				<button
					type="button"
					onclick={handleExportPgn}
					aria-label="Export PGN"
					class="bv-btn inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium cursor-pointer"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
				>
					<Download class="h-3 w-3" aria-hidden="true" />
					<span>PGN</span>
				</button>
			{/if}
			<button
				type="button"
				onclick={exportMarkdown}
				aria-label="Export lesson bundle as Markdown"
				class="bv-btn inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium cursor-pointer"
				style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
			>
				<Download class="h-3 w-3" aria-hidden="true" />
				<span>.md</span>
			</button>
		</div>
	</div>

	{#if expanded}
		<textarea
			rows="4"
			value={content}
			oninput={(e) => handleInput(e.currentTarget.value)}
			placeholder={isAuthenticated
				? 'Write private Markdown lesson notes (auto-saved to your account)...'
				: 'Write private Markdown lesson notes (saved locally in this browser)...'}
			aria-label="Lesson notepad"
			class="mt-2 w-full resize-y rounded-md border p-2.5 text-xs"
			style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
		></textarea>
	{/if}
</div>
