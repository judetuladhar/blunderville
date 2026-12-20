<script lang="ts">
	import { ArrowLeft, Play, Save } from '@lucide/svelte';
	import { isEditableEventTarget } from '$lib/chess/boardGeometry';
	import { isValidBoardFen } from '$lib/chess/fen';
	import {
		createMoveTree,
		deleteNodeBranch,
		getActiveNode,
		getLastMoveSquares,
		playMoveOnTree,
		promoteVariation,
		selectNode,
		setNodeAnnotations,
		setNodeComment,
		setNodeCommentLabel,
		setNodeEvalGlyph,
		setNodeGlyph,
		setNodeNicheGlyph,
		stepBackward,
		stepForwardMainline,
		stepToEnd,
		stepToStart
	} from '$lib/chess/moveTree';
	import { importPgn } from '$lib/chess/pgn';
	import {
		EMPTY_ANNOTATIONS,
		STARTING_FEN,
		type BoardAnnotations,
		type Color,
		type EvalGlyph,
		type MoveGlyph,
		type MoveTreeState,
		type NicheGlyph,
		type PromotionPiece
	} from '$lib/chess/types';
	import PrepBoardColumn from '$lib/components/prep/PrepBoardColumn.svelte';
	import PrepChaptersSidebar from '$lib/components/prep/PrepChaptersSidebar.svelte';
	import PrepToolsSidebar from '$lib/components/prep/PrepToolsSidebar.svelte';
	import PreferencesPopover from '$lib/components/ui/PreferencesPopover.svelte';
	import ThemeToggle from '$lib/components/ui/ThemeToggle.svelte';
	import TourHelpButton from '$lib/components/ui/TourHelpButton.svelte';
	import type { PrepChapterClientModel } from '$lib/server/prep/service';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	let title = $state('');
	let description = $state('');
	let chapters = $state<PrepChapterClientModel[]>([]);
	let activeChapterId = $state('');
	let orientation = $state<Color>('w');
	let freeEditMode = $state(false);
	let showBoardBadges = $state(true);
	let isDirty = $state(false);
	let saveState = $state<'idle' | 'saving' | 'saved' | 'error'>('idle');
	let saveError = $state('');

	$effect(() => {
		title = data.classroom.title;
		description = data.classroom.description;
		chapters = structuredClone(data.chapters);
		activeChapterId = data.classroom.activeChapterId ?? data.chapters[0]?.id ?? '';
		isDirty = false;
		saveState = 'idle';
	});

	let activeChapter = $derived(chapters.find((c) => c.id === activeChapterId) ?? chapters[0]);
	let activeTree = $derived(activeChapter?.moveTree ?? createMoveTree(STARTING_FEN));
	let activeNode = $derived(getActiveNode(activeTree));
	let lastMove = $derived(getLastMoveSquares(activeTree));
	let activeAnnotations = $derived(activeNode.annotations ?? EMPTY_ANNOTATIONS);

	function markDirty(): void {
		isDirty = true;
		saveState = 'idle';
	}

	function updateActiveTree(nextTree: MoveTreeState): void {
		if (!activeChapter) return;
		chapters = chapters.map((c) =>
			c.id === activeChapter.id
				? { ...c, startingFen: nextTree.nodes[nextTree.rootId]?.fen ?? c.startingFen, moveTree: nextTree }
				: c
		);
		markDirty();
	}

	function handleMove(from: string, to: string, promo?: PromotionPiece): void {
		const played = playMoveOnTree(activeTree, from, to, promo);
		if (played) updateActiveTree(played.tree);
	}

	function applyFreeEditFen(nextFen: string, lastMoveUci: string | null = null): void {
		updateActiveTree(createMoveTree(nextFen, lastMoveUci));
	}

	function handleAddChapter(mode: 'blank' | 'fen' | 'pgn', rawInput: string, rawTitle: string): void {
		const id = `chap_${crypto.randomUUID()}`;
		const chTitle = rawTitle.trim() || `Chapter ${chapters.length + 1}`;
		let moveTree = createMoveTree(STARTING_FEN);
		if (mode === 'fen' && isValidBoardFen(rawInput)) moveTree = createMoveTree(rawInput.trim());
		else if (mode === 'pgn' && rawInput.trim()) moveTree = importPgn(rawInput);
		const startingFen = moveTree.nodes[moveTree.rootId]?.fen ?? STARTING_FEN;
		chapters = [...chapters, { id, title: chTitle, startingFen, moveTree, coachNotes: '' }];
		activeChapterId = id;
		markDirty();
	}

	function handleMoveChapter(id: string, dir: -1 | 1): void {
		const idx = chapters.findIndex((c) => c.id === id);
		const target = idx + dir;
		if (idx < 0 || target < 0 || target >= chapters.length) return;
		const next = [...chapters];
		[next[idx], next[target]] = [next[target], next[idx]];
		chapters = next;
		markDirty();
	}

	function handleDuplicateChapter(id: string): void {
		const src = chapters.find((c) => c.id === id);
		if (!src) return;
		const copyId = `chap_${crypto.randomUUID()}`;
		chapters = [...chapters, { ...structuredClone(src), id: copyId, title: `${src.title} (Copy)` }];
		activeChapterId = copyId;
		markDirty();
	}

	function handleDeleteChapter(id: string): void {
		if (chapters.length <= 1) return;
		const next = chapters.filter((c) => c.id !== id);
		chapters = next;
		if (activeChapterId === id) activeChapterId = next[0].id;
		markDirty();
	}

	async function saveAll(): Promise<void> {
		if (saveState === 'saving') return;
		saveState = 'saving';
		saveError = '';
		try {
			const res = await fetch(`/api/prep/${encodeURIComponent(data.classroom.id)}`, {
				method: 'PUT',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ title, description, activeChapterId, chapters })
			});
			if (!res.ok) {
				const errBody = (await res.json().catch(() => ({}))) as { error?: string };
				saveState = 'error';
				saveError = errBody.error ?? 'Failed to save changes.';
				return;
			}
			isDirty = false;
			saveState = 'saved';
		} catch {
			saveState = 'error';
			saveError = 'Network error while saving.';
		}
	}

	function handleKeydown(event: KeyboardEvent): void {
		if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
			event.preventDefault();
			void saveAll();
			return;
		}
		if (isEditableEventTarget(event.target) || event.metaKey || event.ctrlKey || event.altKey) return;
		if (event.key === 'f' || event.key === 'F') {
			event.preventDefault();
			orientation = orientation === 'w' ? 'b' : 'w';
		} else if (event.key === 'ArrowLeft') {
			event.preventDefault();
			updateActiveTree(stepBackward(activeTree));
		} else if (event.key === 'ArrowRight') {
			event.preventDefault();
			updateActiveTree(stepForwardMainline(activeTree));
		} else if (event.key === 'Home') {
			event.preventDefault();
			updateActiveTree(stepToStart(activeTree));
		} else if (event.key === 'End') {
			event.preventDefault();
			updateActiveTree(stepToEnd(activeTree));
		}
	}

	function handleBeforeUnload(event: BeforeUnloadEvent): void {
		if (isDirty) event.preventDefault();
	}
</script>

<svelte:window onkeydown={handleKeydown} onbeforeunload={handleBeforeUnload} />

<div class="min-h-screen px-4 py-4 sm:px-6">
	<header class="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-3">
		<div class="flex items-center gap-3">
			<a href="/prep" class="bv-btn inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium" style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);">
				<ArrowLeft class="h-4 w-4" aria-hidden="true" /><span>Prep Index</span>
			</a>
			<span class="text-xs font-medium" style="color: var(--text-muted);">
				{saveState === 'saving' ? 'Saving...' : saveState === 'saved' ? 'All changes saved' : isDirty ? 'Unsaved changes' : 'Ready'}
			</span>
		</div>

		<div class="flex flex-wrap items-center gap-2">
			<button type="button" onclick={saveAll} disabled={saveState === 'saving'} class="bv-btn inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-sm font-semibold text-[#FFFDF8] cursor-pointer disabled:opacity-60" style="background-color: var(--accent-action);">
				<Save class="h-4 w-4" aria-hidden="true" /><span>Save Changes</span>
			</button>
			<a href={`/host?classroom=${encodeURIComponent(data.classroom.id)}`} class="bv-btn inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium" style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);">
				<Play class="h-4 w-4" aria-hidden="true" /><span>Host This Classroom</span>
			</a>
			<TourHelpButton />
			<PreferencesPopover />
			<ThemeToggle />
		</div>
	</header>

	{#if saveError}
		<p role="alert" class="mx-auto mt-3 max-w-[1400px] rounded-md border px-3 py-2 text-xs" style="background-color: var(--bg-card); border-color: var(--text-primary); color: var(--text-primary);">{saveError}</p>
	{/if}

	<main class="mx-auto mt-4 grid max-w-[1400px] grid-cols-1 items-start gap-4 xl:grid-cols-[270px_auto_minmax(280px,1fr)]">
		<PrepChaptersSidebar
			{title}
			{description}
			{chapters}
			{activeChapterId}
			managedStudents={data.managedStudents}
			onTitleChange={(v) => { title = v; markDirty(); }}
			onDescriptionChange={(v) => { description = v; markDirty(); }}
			onSelectChapter={(id) => (activeChapterId = id)}
			onRenameChapter={(id, next) => { chapters = chapters.map((c) => (c.id === id ? { ...c, title: next } : c)); markDirty(); }}
			onMoveChapter={handleMoveChapter}
			onDuplicateChapter={handleDuplicateChapter}
			onDeleteChapter={handleDeleteChapter}
			onAddChapter={handleAddChapter}
		/>

		<PrepBoardColumn
			fen={activeNode.fen}
			{orientation}
			{lastMove}
			annotations={activeAnnotations}
			activeGlyph={activeNode.glyph ?? null}
			lastMoveUci={activeNode.uci}
			{showBoardBadges}
			{freeEditMode}
			onFlip={() => (orientation = orientation === 'w' ? 'b' : 'w')}
			onToggleFreeEdit={() => (freeEditMode = !freeEditMode)}
			onStepStart={() => updateActiveTree(stepToStart(activeTree))}
			onStepBack={() => updateActiveTree(stepBackward(activeTree))}
			onStepForward={() => updateActiveTree(stepForwardMainline(activeTree))}
			onStepEnd={() => updateActiveTree(stepToEnd(activeTree))}
			onPlayMove={handleMove}
			onAnnotationsChange={(next: BoardAnnotations) => updateActiveTree(setNodeAnnotations(activeTree, activeNode.id, next))}
			onFreeEditFen={applyFreeEditFen}
		/>

		{#if activeChapter}
			<PrepToolsSidebar
				tree={activeTree}
				coachNotes={activeChapter.coachNotes}
				{showBoardBadges}
				onToggleBoardBadges={() => (showBoardBadges = !showBoardBadges)}
				onTreeChange={updateActiveTree}
				onStepStart={() => updateActiveTree(stepToStart(activeTree))}
				onStepBack={() => updateActiveTree(stepBackward(activeTree))}
				onStepForward={() => updateActiveTree(stepForwardMainline(activeTree))}
				onStepEnd={() => updateActiveTree(stepToEnd(activeTree))}
				onSelectNode={(id) => updateActiveTree(selectNode(activeTree, id))}
				onPromoteVariation={(id) => updateActiveTree(promoteVariation(activeTree, id))}
				onDeleteBranch={(id) => updateActiveTree(deleteNodeBranch(activeTree, id))}
				onSetGlyph={(g: MoveGlyph | undefined) => updateActiveTree(setNodeGlyph(activeTree, activeNode.id, g))}
				onSetEvalGlyph={(g: EvalGlyph | undefined) => updateActiveTree(setNodeEvalGlyph(activeTree, activeNode.id, g))}
				onSetNicheGlyph={(g: NicheGlyph | undefined) => updateActiveTree(setNodeNicheGlyph(activeTree, activeNode.id, g))}
				onSetCommentLabel={(lbl) => updateActiveTree(setNodeCommentLabel(activeTree, activeNode.id, lbl))}
				onSetComment={(txt) => updateActiveTree(setNodeComment(activeTree, activeNode.id, txt))}
				onCoachNotesChange={(notes) => { chapters = chapters.map((c) => (c.id === activeChapter.id ? { ...c, coachNotes: notes } : c)); markDirty(); }}
			/>
		{/if}
	</main>
</div>
