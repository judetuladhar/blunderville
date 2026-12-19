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
		if (!showEvalArrows || !evalData || evalData.status !== 'ok') return [];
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

	function handleFreeEditFen(nextFen: string): void {
		const next = applyOptimisticFreeEditFen(activeChapter.id, nextFen);
		optimisticOverlay = next;
		viewNodeId = next.nodeId;
		socket.freeEditFen(activeChapter.id, nextFen);
	}

	function handleAnnotationsChange(next: BoardAnnotations): void {
		if (roomEnded || (!isCoach && !perms.canAnnotate)) return;
		socket.setAnnotations(activeChapter.id, activeNode.id, next);
	}

	async function handleCloneToStudies(): Promise<void> {
		if (cloning) return;
		cloning = true;
		actionError = null;
		try {
			const res = await fetch(`/api/rooms/${encodeURIComponent(data.room.joinCode)}/clone`, {
				method: 'POST'
			});
			const payload = (await res.json()) as { studyId?: string; message?: string };
			if (!res.ok || !payload.studyId) {
				actionError = payload.message ?? 'Could not clone classroom.';
				return;
			}
			clonedStudyId = payload.studyId;
		} catch {
			actionError = 'Network error while cloning classroom.';
		} finally {
			cloning = false;
		}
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
			onEndSession={() => socket.endSession()}
			onReopenSession={() => socket.reopenSession()}
		/>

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

		<div class="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,280px)_minmax(0,1fr)_minmax(0,360px)]">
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
				chat={roomState.chat}
				onSelectChapter={selectChapter}
				onAddChapter={(t, m, p) => socket.addLiveChapter(t, m, p)}
				onRenameParticipant={(id, name) => socket.coachRenameParticipant(id, name)}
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
				topEvalLine={evalData?.status === 'ok' && (isCoach || perms.canUseEngine) ? (evalData.lines[0] ?? null) : null}
				activeGlyph={showBoardBadges ? (activeNode.glyph ?? null) : null}
				readOnly={roomEnded || (!isCoach && !perms.canMove && !perms.canFreeEdit)}
				allowArrows={!roomEnded && (isCoach || perms.canAnnotate)}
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
					showEvalArrows = show;
				}}
				onPlayUci={(uci) => {
					if (uci.length < 4 || roomEnded) return;
					const promo = uci.length > 4 ? (uci[4] as PromotionPiece) : undefined;
					handlePlayMove(uci.slice(0, 2), uci.slice(2, 4), promo);
				}}
			/>
		</div>
	</div>
</div>
