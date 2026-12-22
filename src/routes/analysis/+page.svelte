<script lang="ts">
	import { page } from '$app/state';
	import { FolderOpen } from '@lucide/svelte';
	import type { EvalResponse } from '$lib/chess/evalClient';
	import { isValidBoardFen } from '$lib/chess/fen';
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
	import {
		buildScratchpadChapter,
		createStudyApi,
		deriveDefaultPgnTitle,
		downloadStudyAsPgn,
		handleAnalysisShortcut,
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
	import PageShellHeader from '$lib/components/layout/PageShellHeader.svelte';
	import type {
		SavedStudyDetail,
		SavedStudySummary
	} from '$lib/types/studies';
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
	let showEntryPrompt = $state(false);
	let recentId = $state<string | null>(null);
	let recentTimer: ReturnType<typeof setTimeout> | null = null;

	$effect(() => {
		if (initializedUser !== data.user.id) {
			initializedUser = data.user.id;
			studies = data.studies;
			activeStudy = data.initialStudy;
			activeChapterId = data.initialStudy?.chapters[0]?.id ?? '';
			isDirty = false;
			const paramFen = page.url.searchParams.get('fen');
			if (data.initialStudy === null && paramFen && isValidBoardFen(paramFen)) {
				scratchpadTree = createMoveTree(paramFen);
				showEntryPrompt = false;
			} else {
				showEntryPrompt = data.initialStudy === null;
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
			const title = nextTree.headers?.white && nextTree.headers?.black
				? `${nextTree.headers.white} vs ${nextTree.headers.black}`
				: deriveDefaultPgnTitle(nextTree);
			void fetch('/api/studies/recent', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					id: recentId,
					title,
					chapters: [buildScratchpadChapter(nextTree)]
				})
			})
				.then(async (res) => {
					if (!res.ok) return;
					const payload = (await res.json()) as { study?: SavedStudyDetail };
					if (payload.study) {
						recentId = payload.study.id;
						const summary = toStudySummary(payload.study);
						const exists = studies.some((s) => s.id === summary.id);
						studies = exists
							? studies.map((s) => (s.id === summary.id ? summary : s))
							: [summary, ...studies];
					}
				})
				.catch(() => undefined);
		}, 900);
	}

	function updateCurrentTree(next: MoveTreeState, markDirty = true): void {
		showEntryPrompt = false;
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
	<PageShellHeader title="Analysis & Studies" subtitle="Saved studies, folders, cloud engine, and masters database" />

	<main class="mx-auto mt-5 max-w-[1440px] space-y-3">
		{#if showEntryPrompt}
			<div
				class="flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3 shadow-sm"
				style="background-color: var(--bg-card); border-color: var(--border-subtle);"
			>
				<div class="text-xs" style="color: var(--text-muted);">
					<strong class="text-sm" style="color: var(--text-primary);">Analysis Workspace:</strong>
					Start a fresh board (auto-saved to Recent) or browse your saved Collections.
				</div>
				<div class="flex items-center gap-2 text-xs">
					<button
						type="button"
						onclick={() => (showEntryPrompt = false)}
						class="bv-btn rounded-md px-3 py-1.5 font-semibold text-[#FFFDF8] cursor-pointer"
						style="background-color: var(--accent-action);"
					>
						New Analysis Board
					</button>
					<a
						href="/collections"
						class="bv-btn rounded-md border px-3 py-1.5 font-semibold"
						style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--accent-brand);"
					>
						Browse Collections
					</a>
				</div>
			</div>
		{/if}

		{#if errorMessage}
			<p role="alert" class="rounded-md border px-3 py-2 text-xs font-medium" style="background-color: rgba(200, 62, 59, 0.08); border-color: rgba(200, 62, 59, 0.35); color: #b91c1c;">
				{errorMessage}
			</p>
		{/if}

		<div class="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs" style="background-color: var(--bg-card); border-color: var(--border-subtle);">
			<div class="flex flex-wrap items-center gap-2">
				<a href="/collections" class="bv-btn inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-semibold" style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--accent-brand);">
					<FolderOpen class="h-3.5 w-3.5" aria-hidden="true" />
					<span>Collections &amp; Recent</span>
				</a>
				{#if activeStudy && activeStudy.chapters.length > 1}
					{#each activeStudy.chapters as ch (ch.id)}
						<button type="button" onclick={() => (activeChapterId = ch.id)} class="rounded-md border px-2 py-1 font-medium cursor-pointer" style={ch.id === activeChapterId ? 'background-color: var(--accent-action); border-color: var(--accent-action); color: #FFFDF8;' : 'background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);'}>
							{ch.title}
						</button>
					{/each}
				{/if}
			</div>
			{#if activeStudy}
				<button type="button" onclick={() => downloadStudyAsPgn(activeStudy!)} class="bv-btn rounded-md border px-2.5 py-1 font-medium cursor-pointer" style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);">
					Export PGN
				</button>
			{/if}
		</div>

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
