<script lang="ts">
	import { Lock } from '@lucide/svelte';
	import type { EvalResponse } from '$lib/chess/evalClient';
	import type {
		ChessNode,
		EvalGlyph,
		MoveGlyph,
		MoveTreeCondenseMode,
		MoveTreeState,
		NicheGlyph
	} from '$lib/chess/types';
	import EngineEvalPanel from '$lib/components/chess/EngineEvalPanel.svelte';
	import GlyphPickerBar from '$lib/components/chess/GlyphPickerBar.svelte';
	import MoveList from '$lib/components/chess/MoveList.svelte';
	import OpeningsPanel from '$lib/components/chess/OpeningsPanel.svelte';
	import type { EffectiveParticipantPermissions } from '$lib/types/live';
	import LessonNotepad from './LessonNotepad.svelte';

	type RightTab = 'moves' | 'annotate' | 'engine' | 'openings';

	let {
		classroomId,
		actorId,
		joinCode,
		isAuthenticated,
		initialNote,
		moveTree,
		activeNode,
		coachNotes = '',
		permissions,
		roomEnded,
		initialCondenseMode = 'open',
		showBoardBadges = $bindable(true),
		onSelectNode,
		onSetGlyphsOrComment,
		onEvalUpdate,
		onPlayUci
	}: {
		classroomId: string;
		actorId: string;
		joinCode: string;
		isAuthenticated: boolean;
		initialNote: string;
		moveTree: MoveTreeState;
		activeNode: ChessNode;
		coachNotes?: string;
		permissions: EffectiveParticipantPermissions;
		roomEnded: boolean;
		initialCondenseMode?: MoveTreeCondenseMode;
		showBoardBadges: boolean;
		onSelectNode: (nodeId: string) => void;
		onSetGlyphsOrComment: (
			nodeId: string,
			patch: {
				glyph?: MoveGlyph | null;
				evalGlyph?: EvalGlyph | null;
				nicheGlyph?: NicheGlyph | null;
				comment?: string | null;
				commentLabel?: string | null;
			}
		) => void;
		onEvalUpdate: (evalData: EvalResponse | null, showArrows: boolean) => void;
		onPlayUci: (uci: string) => void;
	} = $props();

	let activeTab = $state<RightTab>('moves');
	let commentLabelDraft = $state('');
	let commentDraft = $state('');

	let visibleTabs = $derived.by(() => {
		const tabs: Array<[RightTab, string]> = [['moves', 'Moves']];
		if (permissions.isCoach || permissions.canAnnotate) tabs.push(['annotate', 'Annotate']);
		if (permissions.isCoach || permissions.canUseEngine) tabs.push(['engine', 'Engine']);
		if (permissions.isCoach || permissions.canUseOpeningsDb) tabs.push(['openings', 'Database']);
		return tabs;
	});

	$effect(() => {
		if (!visibleTabs.some(([key]) => key === activeTab)) {
			activeTab = 'moves';
		}
	});

	$effect(() => {
		commentLabelDraft = activeNode.commentLabel ?? '';
		commentDraft = activeNode.comment ?? '';
	});

	let canEditAnnotation = $derived(!roomEnded && (permissions.isCoach || permissions.canAnnotate));
</script>

<aside
	data-tour="room-right"
	class="flex min-w-0 flex-col gap-3 rounded-lg border p-4 shadow-sm"
	style="background-color: var(--bg-card); border-color: var(--border-subtle); overflow-wrap: anywhere;"
>
	<div
		role="tablist"
		aria-label="Classroom tools"
		class="grid gap-1 rounded-md border p-1 text-xs"
		style={`background-color: var(--bg-elevated); border-color: var(--border-subtle); grid-template-columns: repeat(${visibleTabs.length}, minmax(0, 1fr));`}
	>
		{#each visibleTabs as [tabKey, label] (tabKey)}
			<button
				type="button"
				role="tab"
				aria-selected={activeTab === tabKey}
				onclick={() => (activeTab = tabKey)}
				class="rounded-md px-2 py-1 font-semibold cursor-pointer"
				style={activeTab === tabKey
					? 'background-color: var(--bg-card); color: var(--text-primary); box-shadow: 0 1px 2px rgba(0,0,0,0.06);'
					: 'color: var(--text-muted);'}
			>
				{label}
			</button>
		{/each}
	</div>

	<div class="min-h-60 flex-1">
		{#if activeTab === 'moves'}
			{#if !permissions.isCoach && permissions.moveVisibility === 'hidden'}
				<div
					class="flex flex-col items-center justify-center gap-2 rounded-md border p-6 text-center"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle);"
				>
					<Lock class="h-5 w-5" style="color: var(--text-muted);" aria-hidden="true" />
					<p class="text-sm font-semibold" style="color: var(--text-primary);">
						Calculation Mode Active
					</p>
					<p class="text-xs" style="color: var(--text-muted);">
						Coach has hidden written notation for this position.
					</p>
				</div>
			{:else}
				<MoveList
					tree={moveTree}
					editable={false}
					hideFutureMoves={false}
					{initialCondenseMode}
					{onSelectNode}
				/>
			{/if}
		{:else if activeTab === 'annotate'}
			<div class="space-y-3">
				{#if !canEditAnnotation}
					<p
						class="rounded-md border px-3 py-2 text-xs"
						style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-muted);"
					>
						{roomEnded
							? 'Session ended. Annotations are read-only.'
							: 'Notation editing is currently locked by the coach.'}
					</p>
				{/if}

				<GlyphPickerBar
					disabled={!canEditAnnotation || activeNode.id === moveTree.rootId}
					moveGlyph={activeNode.glyph}
					evalGlyph={activeNode.evalGlyph}
					nicheGlyph={activeNode.nicheGlyph}
					{showBoardBadges}
					onMoveGlyph={(g) => onSetGlyphsOrComment(activeNode.id, { glyph: g ?? null })}
					onEvalGlyph={(g) => onSetGlyphsOrComment(activeNode.id, { evalGlyph: g ?? null })}
					onNicheGlyph={(g) => onSetGlyphsOrComment(activeNode.id, { nicheGlyph: g ?? null })}
					onToggleBoardBadges={() => (showBoardBadges = !showBoardBadges)}
				/>

				<div class="space-y-2 border-t pt-2.5" style="border-color: var(--border-subtle);">
					<input
						type="text"
						disabled={!canEditAnnotation}
						bind:value={commentLabelDraft}
						maxlength="64"
						placeholder="Optional label (e.g. Key Idea)"
						aria-label="Move comment label"
						onblur={() => {
							if (canEditAnnotation) {
								onSetGlyphsOrComment(activeNode.id, { commentLabel: commentLabelDraft });
							}
						}}
						class="w-full rounded-md border px-2.5 py-1.5 text-xs disabled:opacity-50"
						style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
					/>
					<textarea
						rows="3"
						disabled={!canEditAnnotation}
						bind:value={commentDraft}
						placeholder="Add move explanation..."
						aria-label="Move comment"
						onblur={() => {
							if (canEditAnnotation) {
								onSetGlyphsOrComment(activeNode.id, { comment: commentDraft });
							}
						}}
						class="w-full resize-none rounded-md border p-2.5 text-xs disabled:opacity-50"
						style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
					></textarea>
				</div>

				{#if permissions.isCoach && coachNotes}
					<div
						class="rounded-md border p-2.5 text-xs"
						style="background-color: var(--bg-elevated); border-color: var(--border-subtle);"
					>
						<p class="font-bold uppercase tracking-wide" style="color: var(--accent-brand);">
							Private Coach Notes
						</p>
						<p class="mt-1 whitespace-pre-wrap" style="color: var(--text-primary);">{coachNotes}</p>
					</div>
				{/if}
			</div>
		{:else if activeTab === 'engine'}
			<EngineEvalPanel
				fen={activeNode.fen}
				locked={!permissions.isCoach && !permissions.canUseEngine}
				classroomCode={joinCode}
				onBestLineChange={onEvalUpdate}
			/>
		{:else}
			<OpeningsPanel
				fen={activeNode.fen}
				locked={!permissions.isCoach && !permissions.canUseOpeningsDb}
				classroomCode={joinCode}
				canPlayMove={!roomEnded && (permissions.isCoach || permissions.canMove)}
				{onPlayUci}
			/>
		{/if}
	</div>

	<LessonNotepad
		{classroomId}
		{actorId}
		{joinCode}
		{initialNote}
		{isAuthenticated}
		{moveTree}
		{coachNotes}
		canExportPgn={permissions.isCoach || permissions.moveVisibility !== 'hidden'}
		includeCoachNotes={permissions.isCoach}
	/>
</aside>
