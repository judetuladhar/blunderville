<script lang="ts">
	import { ChevronDown, ChevronRight, Download, NotebookPen } from '@lucide/svelte';

	let {
		classroomId,
		actorId,
		joinCode,
		initialNote,
		isAuthenticated
	}: {
		classroomId: string;
		actorId: string;
		joinCode: string;
		initialNote: string;
		isAuthenticated: boolean;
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
		const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
		const url = URL.createObjectURL(blob);
		const anchor = document.createElement('a');
		anchor.href = url;
		anchor.download = `${joinCode.toLowerCase()}-lesson-notes.md`;
		anchor.click();
		URL.revokeObjectURL(url);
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
			<button
				type="button"
				onclick={exportMarkdown}
				aria-label="Export notes as Markdown"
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
