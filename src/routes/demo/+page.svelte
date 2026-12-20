<script lang="ts">
	import { ArrowLeft, RotateCcw, Snowflake, Sun } from '@lucide/svelte';
	import { isEditableEventTarget } from '$lib/chess/boardGeometry';
	import type { EvalResponse } from '$lib/chess/evalClient';
	import {
		createMoveTree,
		getActiveNode,
		getLastMoveSquares,
		playMoveOnTree,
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
		EMPTY_ANNOTATIONS,
		type BoardAnnotations,
		type Color,
		type MoveTreeState,
		type PromotionPiece
	} from '$lib/chess/types';
	import ClassroomBoardColumn from '$lib/components/classroom/ClassroomBoardColumn.svelte';
	import ClassroomRightSidebar from '$lib/components/classroom/ClassroomRightSidebar.svelte';
	import PreferencesPopover from '$lib/components/ui/PreferencesPopover.svelte';
	import ThemeToggle from '$lib/components/ui/ThemeToggle.svelte';
	import TourHelpButton from '$lib/components/ui/TourHelpButton.svelte';
	import {
		computeDemoPermissions,
		createInitialDemoChapters,
		createInitialDemoSettings,
		DEMO_PARTICIPANTS,
		projectDemoTreeForView,
		type DemoChapter
	} from '$lib/demo/demoLesson';
	import type { ClassroomSettings } from '$lib/types/db';

	const initialChapters = createInitialDemoChapters();
	let chapters = $state<DemoChapter[]>(initialChapters);
	let activeChapterId = $state(initialChapters[0].id);
	let viewAs = $state<'coach' | 'student'>('coach');
	let settings = $state<ClassroomSettings>(createInitialDemoSettings());
	let globalFreeze = $state(false);
	let orientation = $state<Color>('w');
	let studentViewNodeId = $state(initialChapters[0].coachCursorNodeId);
	let evalData = $state<EvalResponse | null>(null);
	let showEvalArrows = $state(false);
	let showBoardBadges = $state(true);

	let activeChapter = $derived(chapters.find((c) => c.id === activeChapterId) ?? chapters[0]);
	let perms = $derived(computeDemoPermissions(viewAs, settings, globalFreeze));

	let displayedTree = $derived.by(() => {
		const projected = projectDemoTreeForView(activeChapter, viewAs, perms.moveVisibility);
		if (viewAs === 'coach') return projected;
		if (projected.nodes[studentViewNodeId]) {
			return selectNode(projected, studentViewNodeId);
		}
		return projected;
	});

	let activeNode = $derived(getActiveNode(displayedTree));
	let lastMove = $derived(getLastMoveSquares(displayedTree));
	let engineArrows = $derived(
		showEvalArrows && evalData?.status === 'ok' && (viewAs === 'coach' || perms.canUseEngine)
			? evalData.lines.slice(0, 2).map((l, idx) => ({
					from: l.pv[0].slice(0, 2),
					to: l.pv[0].slice(2, 4),
					rank: (idx === 0 ? 1 : 2) as 1 | 2
				}))
			: []
	);

	function updateActiveChapterTree(nextTree: MoveTreeState, updateCoachCursor: boolean): void {
		chapters = chapters.map((ch) =>
			ch.id === activeChapter.id
				? {
						...ch,
						moveTree: nextTree,
						coachCursorNodeId: updateCoachCursor ? nextTree.activeNodeId : ch.coachCursorNodeId
					}
				: ch
		);
		studentViewNodeId = nextTree.activeNodeId;
	}

	function selectNodeInDemo(nodeId: string): void {
		if (!displayedTree.nodes[nodeId]) return;
		if (viewAs === 'coach') {
			updateActiveChapterTree(selectNode(activeChapter.moveTree, nodeId), true);
		} else {
			studentViewNodeId = nodeId;
		}
	}

	function handlePlayMove(from: string, to: string, promo?: PromotionPiece): void {
		if (viewAs === 'student' && !perms.canMove) return;
		const res = playMoveOnTree(displayedTree, from, to, promo);
		if (!res) return;
		if (viewAs === 'coach') {
			updateActiveChapterTree(res.tree, true);
			return;
		}
		const fullRes = playMoveOnTree(
			selectNode(activeChapter.moveTree, activeNode.id),
			from,
			to,
			promo
		);
		if (fullRes) {
			updateActiveChapterTree(fullRes.tree, false);
			studentViewNodeId = fullRes.node.id;
		}
	}

	function handleFreeEditFen(nextFen: string, lastMoveUci?: string | null): void {
		if (viewAs === 'student' && !perms.canFreeEdit) return;
		const nextTree = createMoveTree(nextFen, lastMoveUci);
		chapters = chapters.map((ch) =>
			ch.id === activeChapter.id
				? { ...ch, startingFen: nextFen, moveTree: nextTree, coachCursorNodeId: nextTree.rootId }
				: ch
		);
		studentViewNodeId = nextTree.rootId;
	}

	function handleAnnotationsChange(next: BoardAnnotations): void {
		if (viewAs === 'student' && !perms.canAnnotate) return;
		if (!activeChapter.moveTree.nodes[activeNode.id]) return;
		const updated = setNodeAnnotations(activeChapter.moveTree, activeNode.id, next);
		updateActiveChapterTree(updated, viewAs === 'coach');
	}

	function handleSetGlyphsOrComment(
		nodeId: string,
		patch: {
			glyph?: Parameters<typeof setNodeGlyph>[2] | null;
			evalGlyph?: Parameters<typeof setNodeEvalGlyph>[2] | null;
			nicheGlyph?: Parameters<typeof setNodeNicheGlyph>[2] | null;
			comment?: string | null;
			commentLabel?: string | null;
		}
	): void {
		if (viewAs === 'student' && !perms.canAnnotate) return;
		let next = activeChapter.moveTree;
		if (!next.nodes[nodeId]) return;
		if (patch.glyph !== undefined) next = setNodeGlyph(next, nodeId, patch.glyph ?? undefined);
		if (patch.evalGlyph !== undefined) next = setNodeEvalGlyph(next, nodeId, patch.evalGlyph ?? undefined);
		if (patch.nicheGlyph !== undefined) next = setNodeNicheGlyph(next, nodeId, patch.nicheGlyph ?? undefined);
		if (patch.comment !== undefined) next = setNodeComment(next, nodeId, patch.comment ?? '');
		if (patch.commentLabel !== undefined) next = setNodeCommentLabel(next, nodeId, patch.commentLabel ?? '');
		updateActiveChapterTree(next, viewAs === 'coach');
	}

	function resetDemo(): void {
		const fresh = createInitialDemoChapters();
		chapters = fresh;
		activeChapterId = fresh[0].id;
		settings = createInitialDemoSettings();
		globalFreeze = false;
		orientation = 'w';
		studentViewNodeId = fresh[0].coachCursorNodeId;
	}

	function handleKeydown(event: KeyboardEvent): void {
		if (isEditableEventTarget(event.target) || event.metaKey || event.ctrlKey || event.altKey) return;
		if (event.key === 'f' || event.key === 'F') {
			event.preventDefault();
			orientation = orientation === 'w' ? 'b' : 'w';
		} else if (event.key === 'ArrowLeft') {
			event.preventDefault();
			selectNodeInDemo(stepBackward(displayedTree).activeNodeId);
		} else if (event.key === 'ArrowRight') {
			event.preventDefault();
			selectNodeInDemo(stepForwardMainline(displayedTree).activeNodeId);
		} else if (event.key === 'Home') {
			event.preventDefault();
			selectNodeInDemo(stepToStart(displayedTree).activeNodeId);
		} else if (event.key === 'End') {
			event.preventDefault();
			selectNodeInDemo(stepToEnd(displayedTree).activeNodeId);
		}
	}
</script>

<svelte:window onkeydown={handleKeydown} />

<div class="min-h-screen px-4 py-4 sm:px-6">
	<div class="mx-auto max-w-[1440px] space-y-4">
		<header class="rounded-lg border px-4 py-3 shadow-sm" style="background-color: var(--bg-card); border-color: var(--border-subtle);">
			<div class="flex flex-wrap items-center justify-between gap-3">
				<div class="flex flex-wrap items-center gap-3">
					<a href="/" class="bv-btn inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium" style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);">
						<ArrowLeft class="h-3.5 w-3.5" aria-hidden="true" /><span>Home</span>
					</a>
					<div>
						<div class="flex items-center gap-2">
							<h1 class="text-base font-bold sm:text-lg" style="color: var(--text-primary);">Blunderville Interactive Demo</h1>
							<span class="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide" style="color: var(--text-muted);">
								<span class="h-2 w-2 rounded-full" style={globalFreeze ? 'background-color: #d97706;' : 'background-color: var(--accent-action);'}></span>
								<span>{globalFreeze ? 'FROZEN' : 'DEMO SANDBOX'}</span>
							</span>
						</div>
						<p class="text-xs" style="color: var(--text-muted);">Ephemeral sandbox. Switch roles to preview Coach controls and Student anti-spoiler visibility.</p>
					</div>
				</div>

				<div class="flex flex-wrap items-center gap-2">
					<div data-tour="demo-role-switch" class="inline-flex items-center rounded-md border p-0.5 text-xs" style="background-color: var(--bg-elevated); border-color: var(--border-subtle);">
						<span class="px-2 font-semibold" style="color: var(--text-muted);">View As:</span>
						{#each [['coach', 'Coach'], ['student', 'Student']] as [role, label] (role)}
							<button
								type="button"
								onclick={() => (viewAs = role as 'coach' | 'student')}
								class="rounded-md px-2.5 py-1 font-semibold cursor-pointer"
								style={viewAs === role ? 'background-color: var(--accent-brand); color: #FFFDF8;' : 'color: var(--text-primary);'}
							>
								{label}
							</button>
						{/each}
					</div>

					{#if viewAs === 'coach'}
						<button type="button" onclick={() => (globalFreeze = !globalFreeze)} class="bv-btn inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-semibold cursor-pointer" style={globalFreeze ? 'background-color: #d97706; border-color: #d97706; color: #FFFDF8;' : 'background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);'}>
							{#if globalFreeze}<Sun class="h-3.5 w-3.5" aria-hidden="true" /><span>Unfreeze</span>{:else}<Snowflake class="h-3.5 w-3.5" aria-hidden="true" /><span>Freeze</span>{/if}
						</button>
					{/if}

					<button type="button" onclick={resetDemo} class="bv-btn inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-medium cursor-pointer" style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);">
						<RotateCcw class="h-3.5 w-3.5" aria-hidden="true" /><span>Reset Demo</span>
					</button>
					<TourHelpButton />
					<PreferencesPopover />
					<ThemeToggle />
				</div>
			</div>
		</header>

		<div class="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,260px)_auto_minmax(0,1fr)]">
			<aside data-tour="room-left" class="flex min-w-0 flex-col gap-4 rounded-lg border p-4 shadow-sm" style="background-color: var(--bg-card); border-color: var(--border-subtle);">
				<div class="space-y-1.5">
					<h2 class="text-xs font-bold uppercase tracking-wide" style="color: var(--text-muted);">Lesson Chapters</h2>
					<div class="space-y-1">
						{#each chapters as chap (chap.id)}
							<button
								type="button"
								onclick={() => { activeChapterId = chap.id; studentViewNodeId = chap.coachCursorNodeId; }}
								class="w-full rounded-md border px-2.5 py-1.5 text-left text-xs font-medium cursor-pointer"
								style={chap.id === activeChapter.id ? 'background-color: var(--accent-brand); border-color: var(--accent-brand); color: #FFFDF8;' : 'background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);'}
							>
								{chap.title}
							</button>
						{/each}
					</div>
				</div>

				<div class="space-y-1.5 border-t pt-3" style="border-color: var(--border-subtle);">
					<h2 class="text-xs font-bold uppercase tracking-wide" style="color: var(--text-muted);">Participants (Simulated)</h2>
					<ul class="space-y-1.5 text-xs">
						{#each DEMO_PARTICIPANTS as p (p.actorId)}
							<li class="flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5" style="background-color: var(--bg-elevated); border-color: var(--border-subtle);">
								<span class="flex items-center gap-2 font-medium" style="color: var(--text-primary);">
									<span class="h-2 w-2 rounded-full" style={p.roleInRoom !== 'coach' && globalFreeze ? 'background-color: #d97706;' : 'background-color: var(--accent-action);'}></span>
									<span>{p.displayName}</span>
								</span>
								<span class="text-[10px] uppercase tracking-wide" style="color: var(--text-muted);">{p.roleInRoom}</span>
							</li>
						{/each}
					</ul>
				</div>

				<p class="border-t pt-3 text-[11px] leading-relaxed" style="border-color: var(--border-subtle); color: var(--text-muted);">
					Local sandbox only. Changes made here stay in your browser and never modify any database.
				</p>
			</aside>

			<ClassroomBoardColumn
				fen={activeNode.fen}
				{orientation}
				{lastMove}
				annotations={activeNode.annotations ?? EMPTY_ANNOTATIONS}
				{engineArrows}
				topEvalLine={evalData?.status === 'ok' && (viewAs === 'coach' || perms.canUseEngine) ? (evalData.lines[0] ?? null) : null}
				activeGlyph={showBoardBadges ? (activeNode.glyph ?? null) : null}
				lastMoveUci={activeNode.uci}
				readOnly={viewAs === 'student' && !perms.canMove && !perms.canFreeEdit}
				allowArrows={viewAs === 'coach' || perms.canAnnotate}
				canFreeEdit={perms.canFreeEdit}
				isCoach={viewAs === 'coach'}
				roomEnded={false}
				roomSettings={settings}
				onFlip={() => (orientation = orientation === 'w' ? 'b' : 'w')}
				onStepStart={() => selectNodeInDemo(stepToStart(displayedTree).activeNodeId)}
				onStepBack={() => selectNodeInDemo(stepBackward(displayedTree).activeNodeId)}
				onStepForward={() => selectNodeInDemo(stepForwardMainline(displayedTree).activeNodeId)}
				onStepEnd={() => selectNodeInDemo(stepToEnd(displayedTree).activeNodeId)}
				onPlayMove={handlePlayMove}
				onAnnotationsChange={handleAnnotationsChange}
				onFreeEditFen={handleFreeEditFen}
				onUpdateSettings={(patch) => (settings = { ...settings, ...patch })}
			/>

			<ClassroomRightSidebar
				classroomId="demo"
				actorId="demo_visitor"
				joinCode=""
				isAuthenticated={false}
				initialNote=""
				moveTree={displayedTree}
				{activeNode}
				coachNotes={viewAs === 'coach' ? activeChapter.coachNotes : ''}
				permissions={perms}
				roomEnded={false}
				bind:showBoardBadges
				onSelectNode={selectNodeInDemo}
				onSetGlyphsOrComment={handleSetGlyphsOrComment}
				onEvalUpdate={(dataOut, show) => { evalData = dataOut; showEvalArrows = show; }}
				onPlayUci={(uci) => handlePlayMove(uci.slice(0, 2), uci.slice(2, 4), (uci[4] as PromotionPiece | undefined) ?? undefined)}
			/>
		</div>
	</div>
</div>
