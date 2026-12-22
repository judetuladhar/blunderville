<script lang="ts">
	import { page } from '$app/state';
	import type { EvalResponse } from '$lib/chess/evalClient';
	import { isValidBoardFen } from '$lib/chess/fen';
	import { exportLessonMarkdownFile, exportPgnFile } from '$lib/chess/lessonExport';
	import {
		createMoveTree,
		deleteNodeBranch,
		getActiveNode,
		getClocksAtNode,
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
		buildScratchpadChapter,
		createStudyApi,
		deriveDefaultPgnTitle,
		downloadStudyAsPgn,
		fetchStudyApi,
		handleAnalysisShortcut,
		saveStudyApi,
		toStudySummary,
		upsertRecentStudyApi
	} from '$lib/chess/studyClient';
	import {
		EMPTY_ANNOTATIONS,
		STARTING_FEN,
		type Color,
		type EngineArrow,
		type MoveTreeState,
		type PromotionPiece
	} from '$lib/chess/types';
	import AnalysisBoardColumn from '$lib/components/analysis/AnalysisBoardColumn.svelte';
	import AnalysisRightSidebar from '$lib/components/analysis/AnalysisRightSidebar.svelte';
	import AnalysisTopBar from '$lib/components/analysis/AnalysisTopBar.svelte';
	import PageShellHeader from '$lib/components/layout/PageShellHeader.svelte';
	import type { SavedStudyDetail, SavedStudySummary } from '$lib/types/studies';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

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
	let evalFen = $state('');
	let showEvalArrows = $state(true);
	let initializedUser = $state('');
	let recentId = $state<string | null>(null);
	let recentTimer: ReturnType<typeof setTimeout> | null = null;

	$effect(() => {
		if (initializedUser !== data.user.id) {
			initializedUser = data.user.id;
			studies = data.studies;
			const wantsNew = page.url.searchParams.get('new') === '1';
			activeStudy = wantsNew ? null : data.initialStudy;
			activeChapterId = activeStudy?.chapters[0]?.id ?? '';
			isDirty = false;
			const paramFen = page.url.searchParams.get('fen');
			if (activeStudy === null && paramFen && isValidBoardFen(paramFen)) {
				scratchpadTree = createMoveTree(paramFen);
			}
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
	let clocks = $derived(getClocksAtNode(currentTree, activeNode.id));
	let activeAnnotations = $derived(activeNode.annotations ?? EMPTY_ANNOTATIONS);

	let engineArrows = $derived.by<EngineArrow[]>(() => {
		if (!showEvalArrows || !evalData || evalData.status !== 'ok' || evalFen !== activeNode.fen) return [];
		const firstUci = evalData.lines[0]?.pv[0];
		if (!firstUci || firstUci.length < 4) return [];
		return [{ from: firstUci.slice(0, 2), to: firstUci.slice(2, 4) }];
	});

	function scheduleRecentSave(nextTree: MoveTreeState): void {
		if (Object.keys(nextTree.nodes).length <= 1) return;
		if (recentTimer) clearTimeout(recentTimer);
		recentTimer = setTimeout(() => {
			void upsertRecentStudyApi(recentId, nextTree).then((saved) => {
				if (!saved) return;
				recentId = saved.id;
				const summary = toStudySummary(saved);
				const exists = studies.some((s) => s.id === summary.id);
				studies = exists ? studies.map((s) => (s.id === summary.id ? summary : s)) : [summary, ...studies];
			});
		}, 900);
	}

	function updateCurrentTree(next: MoveTreeState, markDirty = true): void {
		if (markDirty && next.headers?.orientation) {
			orientation = next.headers.orientation === 'black' ? 'b' : 'w';
		}
		if (!activeStudy || !activeChapter) {
			scratchpadTree = next;
			if (markDirty) scheduleRecentSave(next);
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

	async function loadStudyById(id: string): Promise<void> {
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

	function resetToNewBoard(): void {
		activeStudy = null;
		activeChapterId = '';
		recentId = null;
		scratchpadTree = createMoveTree(STARTING_FEN);
		isDirty = false;
		saveMessage = '';
		errorMessage = null;
	}

	function loadPositionInput(raw: string): void {
		errorMessage = null;
		if (isValidBoardFen(raw)) {
			updateCurrentTree(createMoveTree(raw));
			return;
		}
		const tree = importPgn(raw);
		if (Object.keys(tree.nodes).length <= 1 && !tree.headers?.event && !tree.headers?.white) {
			errorMessage = 'Could not parse FEN or PGN input.';
			return;
		}
		updateCurrentTree(tree);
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
	<PageShellHeader title="Analysis &amp; Studies" subtitle="Saved studies, folders, cloud engine, and masters database" />

	<main class="mx-auto mt-5 max-w-[1440px] space-y-3">
		{#if errorMessage}
			<p role="alert" class="rounded-md border px-3 py-2 text-xs font-medium" style="background-color: rgba(200, 62, 59, 0.08); border-color: rgba(200, 62, 59, 0.35); color: #b91c1c;">
				{errorMessage}
			</p>
		{/if}

		<AnalysisTopBar
			{activeStudy}
			{activeChapterId}
			{studies}
			{isDirty}
			{saving}
			{saveMessage}
			onSelectChapter={(cid) => (activeChapterId = cid)}
			onTitleChange={(t) => {
				if (!activeStudy) return;
				activeStudy = { ...activeStudy, title: t };
				isDirty = true;
			}}
			onSelectStudy={(id) => void loadStudyById(id)}
			onNewBoard={resetToNewBoard}
			onSaveStudy={() => void saveActiveStudy()}
			onSaveToStudies={() => void createStudy(null, true)}
			onExportPgn={() => {
				if (activeStudy) downloadStudyAsPgn(activeStudy);
				else exportPgnFile(currentTree, 'analysis');
			}}
			onExportMarkdown={() =>
				exportLessonMarkdownFile({
					title: activeStudy?.title ?? 'Analysis Board',
					chapters: activeStudy
						? activeStudy.chapters.map((c) => ({
								title: c.title,
								moveTree: c.moveTree,
								coachNotes: c.coachNotes
							}))
						: [{ title: 'Analysis', moveTree: currentTree }],
					includeCoachNotes: true,
					filenameBase: activeStudy?.title ?? 'analysis-board'
				})}
		/>

		<div class="grid grid-cols-1 justify-center gap-4 xl:grid-cols-[auto_minmax(340px,460px)]">
			<AnalysisBoardColumn
				fen={activeNode.fen}
				{orientation}
				{lastMove}
				annotations={activeAnnotations}
				{engineArrows}
				topEvalLine={evalData?.status === 'ok' && evalFen === activeNode.fen ? (evalData.lines[0] ?? null) : null}
				activeGlyph={showBoardBadges ? (activeNode.glyph ?? null) : null}
				lastMoveUci={activeNode.uci}
				pgnHeaders={currentTree.headers}
				whiteClock={clocks.whiteClock}
				blackClock={clocks.blackClock}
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
				onResetBoard={resetToNewBoard}
				onLoadPgn={loadPositionInput}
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
					evalFen = activeNode.fen;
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
