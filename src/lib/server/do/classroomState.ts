import { isValidBoardFen, parseLastMoveInput } from '$lib/chess/fen';
import {
	createMoveTree,
	playMoveOnTree,
	pruneMoveTreeAfterActive,
	setNodeAnnotations,
	setNodeComment,
	setNodeCommentLabel,
	setNodeEvalGlyph,
	setNodeGlyph,
	setNodeNicheGlyph
} from '$lib/chess/moveTree';
import { importPgn } from '$lib/chess/pgn';
import { STARTING_FEN, type MoveTreeState } from '$lib/chess/types';
import {
	type ClassroomSettings,
	type ClassroomStatus,
	type ClassroomVisibility
} from '$lib/types/db';
import type {
	ClientLiveFrame,
	EffectiveParticipantPermissions,
	LiveChapterProjection,
	LiveChatMessage,
	LiveParticipant,
	LiveRoleInRoom,
	ParticipantPermissionsOverride,
	ProjectedRoomState
} from '$lib/types/live';

export interface LiveChapterState {
	id: string;
	sortOrder: number;
	title: string;
	startingFen: string;
	moveTree: MoveTreeState;
	coachCursorNodeId: string;
	coachNotes: string;
}

export interface ClassroomRoomState {
	version: 1;
	classroomId: string;
	joinCode: string;
	title: string;
	status: ClassroomStatus;
	visibility: ClassroomVisibility;
	settings: ClassroomSettings;
	globalFreeze: boolean;
	coachActiveChapterId: string;
	chapters: LiveChapterState[];
	studentOverrides: Record<string, ParticipantPermissionsOverride>;
	participantNameOverrides?: Record<string, string>;
	kickedActors?: Record<string, string>;
	admittedActorIds?: string[];
	handsRaised: Record<string, boolean>;
	chat: LiveChatMessage[];
	dirty: boolean;
	syncedAt: string;
}

export interface IntentApplyResult {
	state: ClassroomRoomState;
	changed: boolean;
	persistToD1Now: boolean;
	dirtyForD1: boolean;
	broadcastState: boolean;
	broadcastPresence: boolean;
	syncPulse?: { chapterId: string; nodeId: string };
	chatMessage?: LiveChatMessage;
	kickTargetActorId?: string;
	error?: { code: string; message: string };
}

const MAX_CHAT_MESSAGES = 100;

export function resolveEffectivePermissions(
	state: ClassroomRoomState,
	actorId: string,
	role: LiveRoleInRoom
): EffectiveParticipantPermissions {
	if (role === 'coach') {
		return {
			isCoach: true,
			frozen: false,
			canMove: true,
			canFreeEdit: true,
			canAnnotate: true,
			canChat: true,
			canEditName: false,
			moveVisibility: 'full',
			canUseEngine: true,
			canUseOpeningsDb: true
		};
	}

	if (state.status === 'ended') {
		return {
			isCoach: false,
			frozen: false,
			canMove: false,
			canFreeEdit: false,
			canAnnotate: false,
			canChat: false,
			canEditName: false,
			moveVisibility: 'full',
			canUseEngine: state.settings.allowEngineEval,
			canUseOpeningsDb: state.settings.allowOpeningsDb
		};
	}

	const override = state.studentOverrides[actorId];
	const frozen = state.globalFreeze || Boolean(override?.frozen);

	return {
		isCoach: false,
		frozen,
		canMove: !frozen && (override?.canMove ?? state.settings.allowStudentMoves),
		canFreeEdit: !frozen && (override?.canFreeEdit ?? state.settings.allowStudentFreeEdit),
		canAnnotate: !frozen && (override?.canAnnotate ?? state.settings.allowStudentNotations),
		canChat: !frozen && !state.settings.chatMuted && !override?.chatMuted,
		canEditName: false,
		moveVisibility: override?.moveVisibility ?? state.settings.studentMoveVisibility,
		canUseEngine: !frozen && (override?.canUseEngine ?? state.settings.allowEngineEval),
		canUseOpeningsDb: !frozen && (override?.canUseOpeningsDb ?? state.settings.allowOpeningsDb)
	};
}

export function projectChaptersForActor(
	chapters: LiveChapterState[],
	perms: EffectiveParticipantPermissions
): LiveChapterProjection[] {
	return chapters.map((ch) => {
		if (perms.isCoach) {
			return {
				id: ch.id,
				sortOrder: ch.sortOrder,
				title: ch.title,
				startingFen: ch.startingFen,
				moveTree: { ...ch.moveTree, activeNodeId: ch.coachCursorNodeId },
				coachNotes: ch.coachNotes
			};
		}

		const cursorNode = ch.moveTree.nodes[ch.coachCursorNodeId] ?? ch.moveTree.nodes[ch.moveTree.rootId];
		let projectedTree: MoveTreeState;

		if (perms.moveVisibility === 'full') {
			projectedTree = { ...ch.moveTree, activeNodeId: cursorNode.id };
		} else if (perms.moveVisibility === 'played_only') {
			projectedTree = pruneMoveTreeAfterActive({
				...ch.moveTree,
				activeNodeId: cursorNode.id
			}).tree;
		} else {
			projectedTree = createMoveTree(cursorNode.fen);
		}

		return {
			id: ch.id,
			sortOrder: ch.sortOrder,
			title: ch.title,
			startingFen: ch.startingFen,
			moveTree: projectedTree
		};
	});
}

export function projectStateForActor(
	state: ClassroomRoomState,
	actorId: string,
	role: LiveRoleInRoom
): ProjectedRoomState {
	const effectivePermissions = resolveEffectivePermissions(state, actorId, role);
	const chapters = projectChaptersForActor(state.chapters, effectivePermissions);
	const activeChapter =
		state.chapters.find((c) => c.id === state.coachActiveChapterId) ?? state.chapters[0];
	const coachActiveNodeId =
		effectivePermissions.moveVisibility === 'hidden' && !effectivePermissions.isCoach
			? 'root'
			: (activeChapter?.coachCursorNodeId ?? 'root');

	const base: ProjectedRoomState = {
		classroomId: state.classroomId,
		joinCode: state.joinCode,
		title: state.title,
		status: state.status,
		visibility: state.visibility,
		settings: state.settings,
		globalFreeze: state.globalFreeze,
		coachActiveChapterId: state.coachActiveChapterId,
		coachActiveNodeId,
		chapters,
		chat: state.chat,
		effectivePermissions
	};

	if (role === 'coach') {
		base.studentOverrides = state.studentOverrides;
		base.kickedParticipants = Object.entries(state.kickedActors ?? {}).map(
			([kickedId, displayName]) => ({ actorId: kickedId, displayName })
		);
	}

	return base;
}

function noOp(state: ClassroomRoomState, code?: string, message?: string): IntentApplyResult {
	return {
		state,
		changed: false,
		persistToD1Now: false,
		dirtyForD1: false,
		broadcastState: false,
		broadcastPresence: false,
		...(code && message ? { error: { code, message } } : {})
	};
}

function updateChapter(
	state: ClassroomRoomState,
	chapterId: string,
	updater: (ch: LiveChapterState) => LiveChapterState
): ClassroomRoomState {
	return {
		...state,
		dirty: true,
		chapters: state.chapters.map((ch) => (ch.id === chapterId ? updater(ch) : ch))
	};
}

export function applyClientIntent(
	state: ClassroomRoomState,
	actor: LiveParticipant,
	frame: ClientLiveFrame,
	now = Date.now()
): IntentApplyResult {
	const isCoach = actor.roleInRoom === 'coach';
	const perms = resolveEffectivePermissions(state, actor.actorId, actor.roleInRoom);

	if (state.status === 'ended' && frame.type !== 'reopen_session') {
		return noOp(state, 'ROOM_ENDED', 'This classroom has ended. Reopen it to continue editing.');
	}

	switch (frame.type) {
		case 'toggle_raise_hand': {
			if (isCoach) {
				return noOp(state);
			}
			const nextHands = { ...state.handsRaised };
			if (nextHands[actor.actorId]) {
				delete nextHands[actor.actorId];
			} else {
				nextHands[actor.actorId] = true;
			}
			return {
				state: { ...state, handsRaised: nextHands },
				changed: true,
				persistToD1Now: false,
				dirtyForD1: false,
				broadcastState: false,
				broadcastPresence: true
			};
		}

		case 'send_chat': {
			if (!perms.canChat) {
				return noOp(
					state,
					perms.frozen ? 'FROZEN' : 'CHAT_MUTED',
					perms.frozen
						? 'Chat is disabled while you are frozen.'
						: 'Chat is currently muted by the coach.'
				);
			}
			const text = frame.text.trim().slice(0, 500);
			if (!text) {
				return noOp(state, 'INVALID_CHAT', 'Chat message cannot be empty.');
			}
			const displayName = state.participantNameOverrides?.[actor.actorId] ?? actor.displayName;
			const chatMessage: LiveChatMessage = {
				id: `msg_${crypto.randomUUID().slice(0, 8)}`,
				actorId: actor.actorId,
				displayName,
				roleInRoom: actor.roleInRoom,
				text,
				createdAt: now
			};
			const nextChat = [...state.chat, chatMessage].slice(-MAX_CHAT_MESSAGES);
			return {
				state: { ...state, chat: nextChat },
				changed: true,
				persistToD1Now: false,
				dirtyForD1: false,
				broadcastState: false,
				broadcastPresence: false,
				chatMessage
			};
		}

		case 'select_chapter': {
			if (!isCoach) {
				return noOp(state, 'FORBIDDEN', 'Only the coach can switch chapters.');
			}
			const target = state.chapters.find((c) => c.id === frame.chapterId);
			if (!target) {
				return noOp(state, 'NOT_FOUND', 'Chapter not found.');
			}
			return {
				state: { ...state, coachActiveChapterId: target.id, dirty: true },
				changed: true,
				persistToD1Now: true,
				dirtyForD1: true,
				broadcastState: true,
				broadcastPresence: false
			};
		}

		case 'add_live_chapter': {
			if (!isCoach) {
				return noOp(state, 'FORBIDDEN', 'Only the coach can add chapters.');
			}
			const title = frame.title.trim().slice(0, 80) || `Chapter ${state.chapters.length + 1}`;
			let moveTree: MoveTreeState;
			let startingFen = STARTING_FEN;

			if (frame.mode === 'fen') {
				const candidate = (frame.payload ?? '').trim();
				if (!isValidBoardFen(candidate)) {
					return noOp(state, 'INVALID_FEN', 'Provided FEN is invalid.');
				}
				startingFen = candidate;
				moveTree = createMoveTree(startingFen);
			} else if (frame.mode === 'pgn') {
				moveTree = importPgn(frame.payload ?? '');
				startingFen = moveTree.nodes[moveTree.rootId]?.fen ?? STARTING_FEN;
				moveTree = { ...moveTree, activeNodeId: moveTree.rootId };
			} else {
				moveTree = createMoveTree(STARTING_FEN);
			}

			const newChapter: LiveChapterState = {
				id: `ch_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`,
				sortOrder: state.chapters.length,
				title,
				startingFen,
				moveTree,
				coachCursorNodeId: moveTree.rootId,
				coachNotes: ''
			};

			return {
				state: {
					...state,
					coachActiveChapterId: newChapter.id,
					chapters: [...state.chapters, newChapter],
					dirty: true
				},
				changed: true,
				persistToD1Now: true,
				dirtyForD1: true,
				broadcastState: true,
				broadcastPresence: false
			};
		}

		case 'play_move': {
			if (!isCoach && (!perms.canMove || state.settings.freeEditMode)) {
				return noOp(state, 'FORBIDDEN', 'Board moves are currently locked for you.');
			}
			const chapter = state.chapters.find((c) => c.id === frame.chapterId);
			if (!chapter) {
				return noOp(state, 'NOT_FOUND', 'Chapter not found.');
			}
			const baseTree: MoveTreeState = {
				...chapter.moveTree,
				activeNodeId: chapter.coachCursorNodeId
			};
			const played = playMoveOnTree(baseTree, frame.from, frame.to, frame.promotion);
			if (!played) {
				return noOp(state, 'ILLEGAL_MOVE', 'Illegal chess move.');
			}
			const nextState = updateChapter(state, chapter.id, (ch) => ({
				...ch,
				moveTree: played.tree,
				coachCursorNodeId: played.node.id
			}));
			return {
				state: nextState,
				changed: true,
				persistToD1Now: false,
				dirtyForD1: true,
				broadcastState: true,
				broadcastPresence: false
			};
		}

		case 'navigate_node': {
			if (!isCoach) {
				return noOp(state, 'FORBIDDEN', 'Only the coach can navigate the shared board.');
			}
			const chapter = state.chapters.find((c) => c.id === frame.chapterId);
			if (!chapter || !chapter.moveTree.nodes[frame.nodeId]) {
				return noOp(state, 'NOT_FOUND', 'Target move node not found.');
			}
			const nextState = updateChapter(state, chapter.id, (ch) => ({
				...ch,
				coachCursorNodeId: frame.nodeId,
				moveTree: { ...ch.moveTree, activeNodeId: frame.nodeId }
			}));
			return {
				state: nextState,
				changed: true,
				persistToD1Now: false,
				dirtyForD1: true,
				broadcastState: true,
				broadcastPresence: false
			};
		}

		case 'set_annotations': {
			if (!isCoach && !perms.canAnnotate) {
				return noOp(state, 'FORBIDDEN', 'Board annotations are locked for you.');
			}
			const chapter = state.chapters.find((c) => c.id === frame.chapterId);
			if (!chapter || !chapter.moveTree.nodes[frame.nodeId]) {
				return noOp(state, 'NOT_FOUND', 'Target node not found.');
			}
			const nextTree = setNodeAnnotations(chapter.moveTree, frame.nodeId, frame.annotations);
			return {
				state: updateChapter(state, chapter.id, (ch) => ({ ...ch, moveTree: nextTree })),
				changed: true,
				persistToD1Now: false,
				dirtyForD1: true,
				broadcastState: true,
				broadcastPresence: false
			};
		}

		case 'set_glyphs_or_comment': {
			if (!isCoach && !perms.canAnnotate) {
				return noOp(state, 'FORBIDDEN', 'Notations and comments are locked for you.');
			}
			const chapter = state.chapters.find((c) => c.id === frame.chapterId);
			if (!chapter || !chapter.moveTree.nodes[frame.nodeId]) {
				return noOp(state, 'NOT_FOUND', 'Target node not found.');
			}
			let nextTree = chapter.moveTree;
			if (frame.glyph !== undefined) {
				nextTree = setNodeGlyph(nextTree, frame.nodeId, frame.glyph ?? undefined);
			}
			if (frame.evalGlyph !== undefined) {
				nextTree = setNodeEvalGlyph(nextTree, frame.nodeId, frame.evalGlyph ?? undefined);
			}
			if (frame.nicheGlyph !== undefined) {
				nextTree = setNodeNicheGlyph(nextTree, frame.nodeId, frame.nicheGlyph ?? undefined);
			}
			if (frame.comment !== undefined) {
				nextTree = setNodeComment(nextTree, frame.nodeId, frame.comment ?? '');
			}
			if (frame.commentLabel !== undefined) {
				nextTree = setNodeCommentLabel(nextTree, frame.nodeId, frame.commentLabel ?? '');
			}
			return {
				state: updateChapter(state, chapter.id, (ch) => ({ ...ch, moveTree: nextTree })),
				changed: true,
				persistToD1Now: false,
				dirtyForD1: true,
				broadcastState: true,
				broadcastPresence: false
			};
		}

		case 'free_edit_fen': {
			if (!isCoach && !perms.canFreeEdit) {
				return noOp(state, 'FORBIDDEN', 'Free movement is locked for you.');
			}
			if (!isValidBoardFen(frame.fen)) {
				return noOp(state, 'INVALID_FEN', 'Invalid board FEN.');
			}
			const chapter = state.chapters.find((c) => c.id === frame.chapterId);
			if (!chapter) {
				return noOp(state, 'NOT_FOUND', 'Chapter not found.');
			}
			const parsedLastMove =
				typeof frame.lastMoveUci === 'string' ? parseLastMoveInput(frame.lastMoveUci) : null;
			const freshTree = createMoveTree(frame.fen, parsedLastMove?.uci ?? null);
			return {
				state: updateChapter(state, chapter.id, (ch) => ({
					...ch,
					startingFen: frame.fen,
					moveTree: freshTree,
					coachCursorNodeId: freshTree.rootId
				})),
				changed: true,
				persistToD1Now: false,
				dirtyForD1: true,
				broadcastState: true,
				broadcastPresence: false
			};
		}

		case 'update_room_settings': {
			if (!isCoach) {
				return noOp(state, 'FORBIDDEN', 'Only the coach can change room settings.');
			}
			const nextSettings: ClassroomSettings = {
				...state.settings,
				...frame.settings
			};
			const lockChanged = nextSettings.roomLocked !== state.settings.roomLocked;
			const nextFreeze =
				typeof frame.globalFreeze === 'boolean' ? frame.globalFreeze : state.globalFreeze;
			return {
				state: {
					...state,
					settings: nextSettings,
					globalFreeze: nextFreeze,
					dirty: true
				},
				changed: true,
				persistToD1Now: lockChanged,
				dirtyForD1: true,
				broadcastState: true,
				broadcastPresence: nextFreeze !== state.globalFreeze
			};
		}

		case 'set_student_override': {
			if (!isCoach) {
				return noOp(state, 'FORBIDDEN', 'Only the coach can update student permissions.');
			}
			const nextOverrides = { ...state.studentOverrides };
			if (frame.override === null) {
				delete nextOverrides[frame.targetActorId];
			} else {
				const merged: ParticipantPermissionsOverride = {
					...nextOverrides[frame.targetActorId],
					...frame.override
				};
				nextOverrides[frame.targetActorId] = merged;
			}
			const nextHands = { ...state.handsRaised };
			if (frame.clearHand) {
				delete nextHands[frame.targetActorId];
			}
			return {
				state: {
					...state,
					studentOverrides: nextOverrides,
					handsRaised: nextHands
				},
				changed: true,
				persistToD1Now: false,
				dirtyForD1: false,
				broadcastState: true,
				broadcastPresence: true
			};
		}

		case 'sync_everyone_to_coach': {
			if (!isCoach) {
				return noOp(state, 'FORBIDDEN', 'Only the coach can sync participants.');
			}
			const activeChapter =
				state.chapters.find((c) => c.id === state.coachActiveChapterId) ?? state.chapters[0];
			return {
				state,
				changed: false,
				persistToD1Now: false,
				dirtyForD1: false,
				broadcastState: false,
				broadcastPresence: false,
				syncPulse: {
					chapterId: state.coachActiveChapterId,
					nodeId: activeChapter?.coachCursorNodeId ?? 'root'
				}
			};
		}

		case 'sync_and_freeze': {
			if (!isCoach) {
				return noOp(state, 'FORBIDDEN', 'Only the coach can freeze the room.');
			}
			const activeChapter =
				state.chapters.find((c) => c.id === state.coachActiveChapterId) ?? state.chapters[0];
			return {
				state: { ...state, globalFreeze: frame.freeze, dirty: true },
				changed: true,
				persistToD1Now: false,
				dirtyForD1: true,
				broadcastState: true,
				broadcastPresence: true,
				...(frame.freeze
					? {
							syncPulse: {
								chapterId: state.coachActiveChapterId,
								nodeId: activeChapter?.coachCursorNodeId ?? 'root'
							}
						}
					: {})
			};
		}

		case 'coach_rename_participant': {
			if (!isCoach) {
				return noOp(state, 'FORBIDDEN', 'Only the coach can rename participants.');
			}
			const nextName = frame.displayName.trim().slice(0, 32);
			if (!nextName) {
				return noOp(state, 'INVALID_NAME', 'Display name cannot be empty.');
			}
			return {
				state: {
					...state,
					participantNameOverrides: {
						...(state.participantNameOverrides ?? {}),
						[frame.targetActorId]: nextName
					}
				},
				changed: true,
				persistToD1Now: false,
				dirtyForD1: false,
				broadcastState: false,
				broadcastPresence: true
			};
		}

		case 'kick_participant': {
			if (!isCoach) {
				return noOp(state, 'FORBIDDEN', 'Only the coach can remove participants.');
			}
			if (!frame.targetActorId || frame.targetActorId === actor.actorId) {
				return noOp(state, 'INVALID_TARGET', 'Cannot remove this participant.');
			}
			const displayName =
				frame.displayName?.trim() ||
				state.participantNameOverrides?.[frame.targetActorId] ||
				'Participant';
			const nextKicked = {
				...(state.kickedActors ?? {}),
				[frame.targetActorId]: displayName
			};
			const nextHands = { ...state.handsRaised };
			delete nextHands[frame.targetActorId];
			const nextAdmitted = (state.admittedActorIds ?? []).filter(
				(id) => id !== frame.targetActorId
			);
			return {
				state: {
					...state,
					kickedActors: nextKicked,
					handsRaised: nextHands,
					admittedActorIds: nextAdmitted
				},
				changed: true,
				persistToD1Now: false,
				dirtyForD1: false,
				broadcastState: true,
				broadcastPresence: true,
				kickTargetActorId: frame.targetActorId
			};
		}

		case 'unkick_participant': {
			if (!isCoach) {
				return noOp(state, 'FORBIDDEN', 'Only the coach can allow participants back.');
			}
			if (!state.kickedActors?.[frame.targetActorId]) {
				return noOp(state);
			}
			const nextKicked = { ...state.kickedActors };
			delete nextKicked[frame.targetActorId];
			return {
				state: {
					...state,
					kickedActors: nextKicked
				},
				changed: true,
				persistToD1Now: false,
				dirtyForD1: false,
				broadcastState: true,
				broadcastPresence: false
			};
		}

		case 'delete_chat_message': {
			if (!isCoach) {
				return noOp(state, 'FORBIDDEN', 'Only the coach can delete chat messages.');
			}
			const nextChat = state.chat.filter((m) => m.id !== frame.messageId);
			return {
				state: { ...state, chat: nextChat },
				changed: nextChat.length !== state.chat.length,
				persistToD1Now: false,
				dirtyForD1: false,
				broadcastState: true,
				broadcastPresence: false
			};
		}

		case 'end_session': {
			if (!isCoach) {
				return noOp(state, 'FORBIDDEN', 'Only the coach can end the classroom.');
			}
			return {
				state: { ...state, status: 'ended', dirty: true },
				changed: true,
				persistToD1Now: true,
				dirtyForD1: true,
				broadcastState: true,
				broadcastPresence: false
			};
		}

		case 'reopen_session': {
			if (!isCoach) {
				return noOp(state, 'FORBIDDEN', 'Only the coach can reopen the classroom.');
			}
			return {
				state: { ...state, status: 'live', dirty: true },
				changed: true,
				persistToD1Now: true,
				dirtyForD1: true,
				broadcastState: true,
				broadcastPresence: false
			};
		}

		default:
			return noOp(state, 'UNKNOWN_FRAME', 'Unsupported message type.');
	}
}
