<script lang="ts">
	import type { EvalResponse } from '$lib/chess/evalClient';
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
	import {
		buildAddedChapter,
		buildScratchpadChapter,
		createFolderApi,
		createStudyApi,
		deleteFolderApi,
		deleteStudyApi,
		deriveDefaultPgnTitle,
		downloadStudyAsPgn,
		duplicateStudyChapter,
		fetchStudyApi,
		handleAnalysisShortcut,
		renameFolderApi,
		reorderStudyChapters,
		saveStudyApi,
		toStudySummary
	} from '$lib/chess/studyClient';
	import {
		EMPTY_ANNOTATIONS,
		type Color,
		type EngineArrow,
		type MoveTreeState,
		type PromotionPiece
	} from '$lib/chess/types';
	import AnalysisBoardColumn from '$lib/components/analysis/AnalysisBoardColumn.svelte';
	import AnalysisRightSidebar from '$lib/components/analysis/AnalysisRightSidebar.svelte';
	import StudyLibrarySidebar from '$lib/components/analysis/StudyLibrarySidebar.svelte';
	import PageShellHeader from '$lib/components/layout/PageShellHeader.svelte';
	import type {
		SavedStudyDetail,
		SavedStudySummary,
		StudyChapter,
		StudyFolderItem
	} from '$lib/types/studies';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	let folders = $state<StudyFolderItem[]>([]);
	let studies = $state<SavedStudySummary[]>([]);
	let activeStudy = $state<SavedStudyDetail | null>(null);
	let activeChapterId = $state('');
	let scratchpadTree = $state<MoveTreeState>(createMoveTree());

	let orientation = $state<Color>('w');
	let freeEditMode = $state(false);
	let showBoardBadges = $state(true);
	let isDirty = $state(false);
	let saving = $state(false);
	let saveMessage = $state('');
	let errorMessage = $state<string | null>(null);
	let evalData = $state<EvalResponse | null>(null);
	let showEvalArrows = $state(true);
	let initializedUser = $state('');

	$effect(() => {
		if (initializedUser !== data.user.id) {
			initializedUser = data.user.id;
			folders = data.folders;
			studies = data.studies;
			activeStudy = data.initialStudy;
			activeChapterId = data.initialStudy?.chapters[0]?.id ?? '';
			isDirty = false;
		}
	});

	let activeChapter = $derived(
		activeStudy
			? (activeStudy.chapters.find((c) => c.id === activeChapterId) ?? activeStudy.chapters[0])
			: null
	);
	let currentTree = $derived(activeChapter ? activeChapter.moveTree : scratchpadTree);
	let activeNode = $derived(getActiveNode(currentTree));
	let lastMove = $derived(getLastMoveSquares(currentTree));
	let activeAnnotations = $derived(activeNode.annotations ?? EMPTY_ANNOTATIONS);

	let engineArrows = $derived.by<EngineArrow[]>(() => {
		if (!showEvalArrows || !evalData || evalData.status !== 'ok') return [];
		const firstUci = evalData.lines[0]?.pv[0];
		if (!firstUci || firstUci.length < 4) return [];
		return [{ from: firstUci.slice(0, 2), to: firstUci.slice(2, 4) }];
	});

	function updateCurrentTree(next: MoveTreeState, markDirty = true): void {
		if (!activeStudy || !activeChapter) {
			scratchpadTree = next;
			return;
		}
		activeStudy = {
			...activeStudy,
			chapters: activeStudy.chapters.map((ch) =>
				ch.id === activeChapter.id ? { ...ch, moveTree: next } : ch
			)
		};
		if (markDirty) {
			isDirty = true;
			saveMessage = '';
		}
	}

	async function saveActiveStudy(): Promise<void> {
		if (!activeStudy || saving) return;
		saving = true;
		errorMessage = null;
		const res = await saveStudyApi(activeStudy);
		saving = false;
		if (res.error || !res.study) {
			errorMessage = res.error ?? 'Could not save study.';
			return;
		}
		activeStudy = res.study;
		studies = studies.map((s) => (s.id === res.study!.id ? toStudySummary(res.study!) : s));
		isDirty = false;
		saveMessage = 'Saved';
	}

	async function createStudy(folderId: string | null = null, fromScratchpad = false): Promise<void> {
		if (saving) return;
		saving = true;
		errorMessage = null;
		const res = await createStudyApi({
			title: fromScratchpad ? deriveDefaultPgnTitle(scratchpadTree) : 'Untitled PGN',
			folderId,
			chapters: fromScratchpad ? [buildScratchpadChapter(scratchpadTree)] : undefined
		});
		saving = false;
		if (res.error || !res.study) {
			errorMessage = res.error ?? 'Could not create study.';
			return;
		}
		studies = [toStudySummary(res.study), ...studies];
		activeStudy = res.study;
		activeChapterId = res.study.chapters[0]?.id ?? '';
		isDirty = false;
		saveMessage = 'Created';
	}

	async function selectStudy(id: string): Promise<void> {
		if (isDirty && !confirm('You have unsaved changes. Switch studies anyway?')) return;
		errorMessage = null;
		const res = await fetchStudyApi(id);
		if (res.error || !res.study) {
			errorMessage = res.error ?? 'Could not load study.';
			return;
		}
		activeStudy = res.study;
		activeChapterId = res.study.chapters[0]?.id ?? '';
		isDirty = false;
		saveMessage = '';
	}

	async function deleteStudy(id: string): Promise<void> {
		if (!(await deleteStudyApi(id))) {
			errorMessage = 'Could not delete study.';
			return;
		}
		studies = studies.filter((s) => s.id !== id);
		if (activeStudy?.id === id) {
			activeStudy = null;
			activeChapterId = '';
			isDirty = false;
		}
	}

	function mutateChapters(chapters: StudyChapter[]): void {
		if (!activeStudy) return;
		activeStudy = { ...activeStudy, chapters: chapters.map((c, idx) => ({ ...c, sortOrder: idx })) };
		isDirty = true;
	}

	function addChapter(title: string, mode: 'blank' | 'fen' | 'pgn', payload?: string): void {
		if (!activeStudy) return;
		const ch = buildAddedChapter(activeStudy.chapters.length, title, mode, payload);
		activeStudy = { ...activeStudy, chapters: [...activeStudy.chapters, ch] };
		activeChapterId = ch.id;
		isDirty = true;
	}

	function handleKeyDown(event: KeyboardEvent): void {
		handleAnalysisShortcut(event, {
			onSave: () => (activeStudy ? void saveActiveStudy() : void createStudy(null, true)),
			onFlip: () => (orientation = orientation === 'w' ? 'b' : 'w'),
			onBack: () => updateCurrentTree(stepBackward(currentTree), false),
			onForward: () => updateCurrentTree(stepForwardMainline(currentTree), false),
			onStart: () => updateCurrentTree(stepToStart(currentTree), false),
			onEnd: () => updateCurrentTree(stepToEnd(currentTree), false)
		});
	}
</script>

<svelte:window
	onkeydown={handleKeyDown}
	onbeforeunload={(e) => {
		if (activeStudy && isDirty) e.preventDefault();
	}}
/>

<div class="min-h-screen px-4 py-5 sm:px-6">
	<PageShellHeader title="Analysis & Studies" subtitle="Saved studies, folders, cloud engine, and masters database" />

	<main class="mx-auto mt-5 max-w-[1440px] space-y-3">
		{#if errorMessage}
			<p role="alert" class="rounded-md border px-3 py-2 text-xs font-medium" style="background-color: rgba(200, 62, 59, 0.08); border-color: rgba(200, 62, 59, 0.35); color: #b91c1c;">
				{errorMessage}
			</p>
		{/if}

		<div class="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,270px)_auto_minmax(0,1fr)]">
			<StudyLibrarySidebar
				{folders}
				{studies}
				{activeStudy}
				{activeChapterId}
				onSelectScratchpad={() => {
					if (isDirty && !confirm('Discard unsaved study edits?')) return;
					activeStudy = null;
					activeChapterId = '';
					isDirty = false;
				}}
				onSaveScratchpadAsStudy={(folderId) => void createStudy(folderId ?? null, true)}
				onExportPgn={() => activeStudy && downloadStudyAsPgn(activeStudy)}
				onSelectStudy={(id) => void selectStudy(id)}
				onCreateStudy={(folderId) => void createStudy(folderId ?? null, false)}
				onDeleteStudy={(id) => void deleteStudy(id)}
				onCreateFolder={async (name) => {
					const created = await createFolderApi(name);
					if (created) folders = [...folders, created];
				}}
				onRenameFolder={async (id, name) => {
					const renamed = await renameFolderApi(id, name);
					if (renamed) folders = folders.map((f) => (f.id === id ? renamed : f));
				}}
				onDeleteFolder={async (id) => {
					if (!(await deleteFolderApi(id))) return;
					folders = folders.filter((f) => f.id !== id);
					studies = studies.map((s) => (s.folderId === id ? { ...s, folderId: null } : s));
					if (activeStudy?.folderId === id) activeStudy = { ...activeStudy, folderId: null };
				}}
				onUpdateStudyMeta={(patch) => {
					if (!activeStudy) return;
					activeStudy = { ...activeStudy, ...patch };
					isDirty = true;
				}}
				onSelectChapter={(id) => (activeChapterId = id)}
				onAddChapter={addChapter}
				onRenameChapter={(id, title) => {
					if (activeStudy) mutateChapters(activeStudy.chapters.map((c) => (c.id === id ? { ...c, title } : c)));
				}}
				onMoveChapter={(id, dir) => {
					if (!activeStudy) return;
					const next = reorderStudyChapters(activeStudy.chapters, id, dir);
					if (next) mutateChapters(next);
				}}
				onDuplicateChapter={(id) => {
					if (!activeStudy) return;
					const dup = duplicateStudyChapter(activeStudy.chapters, id);
					if (!dup) return;
					mutateChapters(dup.chapters);
					activeChapterId = dup.newChapterId;
				}}
				onDeleteChapter={(id) => {
					if (!activeStudy || activeStudy.chapters.length <= 1) return;
					const next = activeStudy.chapters.filter((c) => c.id !== id);
					mutateChapters(next);
					if (activeChapterId === id) activeChapterId = next[0].id;
				}}
			/>

			<AnalysisBoardColumn
				fen={activeNode.fen}
				{orientation}
				{lastMove}
				annotations={activeAnnotations}
				{engineArrows}
				topEvalLine={evalData?.status === 'ok' ? (evalData.lines[0] ?? null) : null}
				activeGlyph={showBoardBadges ? (activeNode.glyph ?? null) : null}
				lastMoveUci={activeNode.uci}
				{freeEditMode}
				isStudyMode={activeStudy !== null}
				studyTitle={activeStudy?.title ?? ''}
				{isDirty}
				{saving}
				{saveMessage}
				onSaveStudy={() => void saveActiveStudy()}
				onSaveScratchpad={() => void createStudy(null, true)}
				onFlip={() => (orientation = orientation === 'w' ? 'b' : 'w')}
				onToggleFreeEdit={() => (freeEditMode = !freeEditMode)}
				onClearAnnotations={() => updateCurrentTree(setNodeAnnotations(currentTree, activeNode.id, EMPTY_ANNOTATIONS))}
				onStepStart={() => updateCurrentTree(stepToStart(currentTree), false)}
				onStepBack={() => updateCurrentTree(stepBackward(currentTree), false)}
				onStepForward={() => updateCurrentTree(stepForwardMainline(currentTree), false)}
				onStepEnd={() => updateCurrentTree(stepToEnd(currentTree), false)}
				onPlayMove={(from, to, promo?: PromotionPiece) => {
					const played = playMoveOnTree(currentTree, from, to, promo);
					if (played) updateCurrentTree(played.tree);
				}}
				onAnnotationsChange={(next) => updateCurrentTree(setNodeAnnotations(currentTree, activeNode.id, next))}
				onFreeEditFen={(nextFen, nextLastMoveUci) =>
					updateCurrentTree(createMoveTree(nextFen, nextLastMoveUci ?? null))}
			/>

			<AnalysisRightSidebar
				tree={currentTree}
				{activeNode}
				bind:showBoardBadges
				onTreeChange={(next) => updateCurrentTree(next)}
				onSelectNode={(id) => updateCurrentTree(selectNode(currentTree, id), false)}
				onPromoteVariation={(id) => updateCurrentTree(promoteVariation(currentTree, id))}
				onDeleteBranch={(id) => updateCurrentTree(deleteNodeBranch(currentTree, id))}
				onSetMoveGlyph={(g) => updateCurrentTree(setNodeGlyph(currentTree, activeNode.id, g))}
				onSetEvalGlyph={(g) => updateCurrentTree(setNodeEvalGlyph(currentTree, activeNode.id, g))}
				onSetNicheGlyph={(g) => updateCurrentTree(setNodeNicheGlyph(currentTree, activeNode.id, g))}
				onSetCommentLabel={(l) => updateCurrentTree(setNodeCommentLabel(currentTree, activeNode.id, l))}
				onSetComment={(c) => updateCurrentTree(setNodeComment(currentTree, activeNode.id, c))}
				onEvalUpdate={(dataOut, show) => {
					evalData = dataOut;
					showEvalArrows = show;
				}}
				onPlayUci={(uci) => {
					if (uci.length < 4) return;
					const promo = uci.length > 4 ? (uci[4] as PromotionPiece) : undefined;
					const played = playMoveOnTree(currentTree, uci.slice(0, 2), uci.slice(2, 4), promo);
					if (played) updateCurrentTree(played.tree);
				}}
			/>
		</div>
	</main>
</div>
