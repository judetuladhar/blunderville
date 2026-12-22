<script lang="ts">
	import type { EvalResponse } from '$lib/chess/evalClient';
	import {
		EMPTY_ANNOTATIONS,
		type BoardAnnotations,
		type Color,
		type EngineArrow,
		type PromotionPiece
	} from '$lib/chess/types';
	import ClassroomBoardColumn from '$lib/components/classroom/ClassroomBoardColumn.svelte';
	import ClassroomHeaderBar from '$lib/components/classroom/ClassroomHeaderBar.svelte';
	import ClassroomLeftSidebar from '$lib/components/classroom/ClassroomLeftSidebar.svelte';
	import ClassroomRightSidebar from '$lib/components/classroom/ClassroomRightSidebar.svelte';
	import {
		applyOptimisticFreeEditFen,
		applyOptimisticMove,
		cloneClassroomToStudiesApi,
		handleClassroomShortcut,
		type OptimisticOverlay
	} from '$lib/live/classroomHelpers';
	import { ClassroomSocketClient } from '$lib/live/classroomSocket.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const socket = new ClassroomSocketClient();

	let viewChapterId = $state('');
	let viewNodeId = $state('root');
	let followCoach = $state(true);
	let orientation = $state<Color>('w');
	let showBoardBadges = $state(true);
	let evalData = $state<EvalResponse | null>(null);
	let evalFen = $state('');
	let showEvalArrows = $state(true);
	let cloning = $state(false);
	let clonedStudyId = $state<string | null>(null);
	let actionError = $state<string | null>(null);
	let initializedRoomId = $state('');
	let optimisticOverlay = $state<OptimisticOverlay | null>(null);

	$effect(() => {
		if (initializedRoomId !== data.room.id) {
			initializedRoomId = data.room.id;
			viewChapterId = data.initialState.coachActiveChapterId;
			viewNodeId = data.initialState.coachActiveNodeId;
			followCoach =
				data.roleInRoom === 'coach' ? true : data.initialState.settings.followCoachDefault;
		}
	});

	$effect(() => {
		socket.connect(data.room.joinCode);
		return () => socket.disconnect();
	});

	$effect(() => {
		socket.stateVersion;
		socket.errorVersion;
		optimisticOverlay = null;
	});

	let roomState = $derived(socket.roomState ?? data.initialState);
	let perms = $derived(roomState.effectivePermissions);
	let isCoach = $derived(perms.isCoach);
	let roomEnded = $derived(roomState.status === 'ended');

	let activeChapter = $derived(
		roomState.chapters.find((c) => c.id === viewChapterId) ??
			roomState.chapters.find((c) => c.id === roomState.coachActiveChapterId) ??
			roomState.chapters[0]
	);

	let displayedTree = $derived(
		optimisticOverlay && optimisticOverlay.chapterId === activeChapter.id
			? optimisticOverlay.tree
			: activeChapter.moveTree
	);

	let safeViewNodeId = $derived(
		optimisticOverlay && optimisticOverlay.chapterId === activeChapter.id
			? optimisticOverlay.nodeId
			: displayedTree.nodes[viewNodeId]
				? viewNodeId
				: (displayedTree.activeNodeId ?? displayedTree.rootId ?? 'root')
	);

	let activeNode = $derived(
		displayedTree.nodes[safeViewNodeId] ?? displayedTree.nodes[displayedTree.rootId]
	);

	let lastMove = $derived(
		activeNode.uci && activeNode.uci.length >= 4
			? { from: activeNode.uci.slice(0, 2), to: activeNode.uci.slice(2, 4) }
			: null
	);

	let engineArrows = $derived.by<EngineArrow[]>(() => {
		if (!showEvalArrows || !evalData || evalData.status !== 'ok' || evalFen !== activeNode.fen) return [];
		if (!isCoach && !perms.canUseEngine) return [];
		const firstUci = evalData.lines[0]?.pv[0];
		if (!firstUci || firstUci.length < 4) return [];
		return [{ from: firstUci.slice(0, 2), to: firstUci.slice(2, 4) }];
	});

	let selfParticipant = $derived(
		socket.participants.find((p) => p.actorId === data.actor.id) ?? socket.self
	);

	$effect(() => {
		const coachCh = roomState.coachActiveChapterId;
		const coachNode = roomState.coachActiveNodeId;
		if (!roomEnded && (isCoach || followCoach)) {
			viewChapterId = coachCh;
			viewNodeId = coachNode;
		}
	});

	$effect(() => {
		const pulse = socket.lastSyncPulse;
		if (pulse && !isCoach && !roomEnded) {
			followCoach = true;
			viewChapterId = pulse.chapterId;
			viewNodeId = pulse.nodeId;
		}
	});

	function selectChapter(chapterId: string): void {
		optimisticOverlay = null;
		if (isCoach && !roomEnded) {
			socket.selectChapter(chapterId);
			return;
		}
		followCoach = false;
		const target = roomState.chapters.find((c) => c.id === chapterId);
		if (target) {
			viewChapterId = target.id;
			viewNodeId = target.moveTree.activeNodeId;
		}
	}

	function selectNode(nodeId: string): void {
		optimisticOverlay = null;
		if (isCoach && !roomEnded) {
			socket.navigateNode(activeChapter.id, nodeId);
			return;
		}
		followCoach = false;
		viewNodeId = nodeId;
	}

	function handlePlayMove(from: string, to: string, promo?: PromotionPiece): void {
		const next = applyOptimisticMove(
			activeChapter.id,
			displayedTree,
			activeNode.id,
			from,
			to,
			promo
		);
		if (next) {
			optimisticOverlay = next;
			viewNodeId = next.nodeId;
		}
		socket.playMove(activeChapter.id, from, to, promo);
	}

	function handleFreeEditFen(nextFen: string, lastMoveUci?: string | null): void {
		const next = applyOptimisticFreeEditFen(activeChapter.id, nextFen, lastMoveUci ?? null);
		optimisticOverlay = next;
		viewNodeId = next.nodeId;
		socket.freeEditFen(activeChapter.id, nextFen, lastMoveUci ?? null);
	}

	function handleAnnotationsChange(next: BoardAnnotations): void {
		if (roomEnded || (!isCoach && !perms.canAnnotate)) return;
		socket.setAnnotations(activeChapter.id, activeNode.id, next);
	}

	async function handleCloneToStudies(): Promise<void> {
		if (cloning) return;
		cloning = true;
		actionError = null;
		const res = await cloneClassroomToStudiesApi(data.room.joinCode);
		if (res.studyId) clonedStudyId = res.studyId;
		else actionError = res.error ?? 'Could not clone classroom.';
		cloning = false;
	}

	function stepEnd(): void {
		let cursor = activeNode;
		while (cursor.childrenIds[0] && displayedTree.nodes[cursor.childrenIds[0]]) {
			cursor = displayedTree.nodes[cursor.childrenIds[0]];
		}
		selectNode(cursor.id);
	}
</script>

<svelte:window
	onkeydown={(event) =>
		handleClassroomShortcut(event, {
			onFlip: () => (orientation = orientation === 'w' ? 'b' : 'w'),
			onBack: () => activeNode.parentId && selectNode(activeNode.parentId),
			onForward: () => activeNode.childrenIds[0] && selectNode(activeNode.childrenIds[0]),
			onStart: () => selectNode(displayedTree.rootId),
			onEnd: stepEnd
		})}
/>

<div class="min-h-screen px-3 py-4 sm:px-5">
	<div class="mx-auto max-w-[1440px] space-y-4">
		<ClassroomHeaderBar
			title={roomState.title}
			joinCode={roomState.joinCode}
			status={roomState.status}
			globalFreeze={roomState.globalFreeze}
			roomLocked={roomState.settings.roomLocked}
			{isCoach}
			isAuthenticated={data.actor.kind === 'user'}
			socketStatus={socket.status}
			latencyMs={socket.latencyMs}
			{followCoach}
			handRaised={Boolean(selfParticipant?.handRaised)}
			{cloning}
			{clonedStudyId}
			onToggleFollowCoach={() => {
				followCoach = !followCoach;
				if (followCoach) {
					viewChapterId = roomState.coachActiveChapterId;
					viewNodeId = roomState.coachActiveNodeId;
				}
			}}
			onToggleRaiseHand={() => socket.toggleRaiseHand()}
			onCloneToStudies={handleCloneToStudies}
			onSyncEveryone={() => socket.syncEveryoneToCoach()}
			onSyncAndFreeze={(freeze) => socket.syncAndFreeze(freeze)}
			onToggleRoomLock={() => socket.updateRoomSettings({ roomLocked: !roomState.settings.roomLocked })}
			onEndSession={() => socket.endSession()}
			onReopenSession={() => socket.reopenSession()}
		/>

		{#if socket.status === 'kicked'}
			<div class="mx-auto max-w-md rounded-lg border p-6 text-center shadow-sm space-y-3" style="background-color: var(--bg-card); border-color: var(--border-subtle);">
				<h2 class="text-lg font-bold" style="color: var(--text-primary);">Removed by coach</h2>
				<p class="text-sm" style="color: var(--text-muted);">{socket.kickedMessage ?? 'You were removed from this classroom by the coach.'}</p>
				<a href={data.actor.kind === 'user' ? '/dashboard' : '/'} class="bv-btn inline-flex items-center rounded-md px-4 py-2 text-xs font-semibold text-[#FFFDF8]" style="background-color: var(--accent-action);">
					{data.actor.kind === 'user' ? 'Back to Dashboard' : 'Back to Home'}
				</a>
			</div>
		{:else}
		{#if socket.status === 'unsupported_dev_mode'}
			<p class="rounded-md border px-3 py-2 text-xs" style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-muted);">
				Running in <code class="font-mono">vite dev</code> archive mode. Run <code class="font-mono">npm run preview</code> and open <code class="font-mono">http://localhost:8787</code> for live multi-tab WebSockets.
			</p>
		{/if}

		{#if socket.lastError || actionError}
			<p role="alert" class="rounded-md border px-3 py-2 text-xs font-medium" style="background-color: rgba(200, 62, 59, 0.08); border-color: rgba(200, 62, 59, 0.35); color: #b91c1c;">
				{actionError ?? socket.lastError}
			</p>
		{/if}

		<div class="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,260px)_auto_minmax(0,1fr)]">
			<ClassroomLeftSidebar
				chapters={roomState.chapters}
				activeChapterId={activeChapter.id}
				participants={socket.participants}
				selfActorId={data.actor.id}
				{isCoach}
				canChat={perms.canChat}
				frozen={perms.frozen}
				{roomEnded}
				roomSettings={roomState.settings}
				studentOverrides={roomState.studentOverrides}
				kickedParticipants={roomState.kickedParticipants}
				chat={roomState.chat}
				onSelectChapter={selectChapter}
				onAddChapter={(t, m, p) => socket.addLiveChapter(t, m, p)}
				onRenameParticipant={(id, name) => socket.coachRenameParticipant(id, name)}
				onKickParticipant={(id) => socket.kickParticipant(id)}
				onUnkickParticipant={(id) => socket.unkickParticipant(id)}
				onSetOverride={(id, ov, clear) => socket.setStudentOverride(id, ov, clear)}
				onSendChat={(text) => socket.sendChat(text)}
				onToggleChatMute={() => socket.updateRoomSettings({ chatMuted: !roomState.settings.chatMuted })}
				onDeleteMessage={(msgId) => socket.deleteChatMessage(msgId)}
			/>

			<ClassroomBoardColumn
				fen={activeNode.fen}
				{orientation}
				{lastMove}
				annotations={activeNode.annotations ?? EMPTY_ANNOTATIONS}
				{engineArrows}
				topEvalLine={evalData?.status === 'ok' && evalFen === activeNode.fen && (isCoach || perms.canUseEngine) ? (evalData.lines[0] ?? null) : null}
				activeGlyph={showBoardBadges ? (activeNode.glyph ?? null) : null}
				lastMoveUci={activeNode.uci}
				readOnly={roomEnded || (!isCoach && !perms.canMove && !perms.canFreeEdit)}
				canMove={perms.canMove} frozen={perms.frozen}
				allowArrows={!roomEnded && (isCoach || (perms.canAnnotate && !perms.frozen))}
				canFreeEdit={perms.canFreeEdit}
				{isCoach}
				{roomEnded}
				roomSettings={roomState.settings}
				onFlip={() => (orientation = orientation === 'w' ? 'b' : 'w')}
				onStepStart={() => selectNode(displayedTree.rootId)}
				onStepBack={() => activeNode.parentId && selectNode(activeNode.parentId)}
				onStepForward={() => activeNode.childrenIds[0] && selectNode(activeNode.childrenIds[0])}
				onStepEnd={stepEnd}
				onPlayMove={handlePlayMove}
				onAnnotationsChange={handleAnnotationsChange}
				onFreeEditFen={handleFreeEditFen}
				onUpdateSettings={(patch) => socket.updateRoomSettings(patch)}
			/>

			<ClassroomRightSidebar
				classroomId={roomState.classroomId}
				actorId={data.actor.id}
				joinCode={roomState.joinCode}
				isAuthenticated={data.actor.kind === 'user'}
				initialNote={data.initialNote}
				moveTree={displayedTree}
				{activeNode}
				coachNotes={activeChapter.coachNotes ?? ''}
				permissions={perms}
				{roomEnded}
				bind:showBoardBadges
				onSelectNode={selectNode}
				onSetGlyphsOrComment={(nodeId, patch) => socket.setGlyphsOrComment(activeChapter.id, nodeId, patch)}
				onEvalUpdate={(dataOut, show) => {
					evalData = dataOut;
					evalFen = activeNode.fen;
					showEvalArrows = show;
				}}
				onPlayUci={(uci) => {
					if (uci.length < 4 || roomEnded) return;
					const promo = uci.length > 4 ? (uci[4] as PromotionPiece) : undefined;
					handlePlayMove(uci.slice(0, 2), uci.slice(2, 4), promo);
				}}
			/>
		</div>
		{/if}
	</div>
</div>
