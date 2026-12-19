import type {
	BoardAnnotations,
	EvalGlyph,
	MoveGlyph,
	MoveTreeState,
	NicheGlyph,
	PromotionPiece
} from '$lib/chess/types';
import type {
	ClassroomSettings,
	ClassroomStatus,
	ClassroomVisibility,
	StudentMoveVisibility
} from '$lib/types/db';

export type LiveRoleInRoom = 'coach' | 'student' | 'guest';

export interface LiveParticipant {
	actorId: string;
	kind: 'user' | 'guest';
	roleInRoom: LiveRoleInRoom;
	displayName: string;
	connectedAt: number;
	handRaised?: boolean;
	frozen?: boolean;
}

export interface LiveSocketAttachment extends LiveParticipant {
	classroomId: string;
	joinCode: string;
}

export interface ParticipantPermissionsOverride {
	frozen?: boolean;
	canMove?: boolean;
	canFreeEdit?: boolean;
	canAnnotate?: boolean;
	chatMuted?: boolean;
	moveVisibility?: StudentMoveVisibility;
	canUseEngine?: boolean;
	canUseOpeningsDb?: boolean;
}

export interface EffectiveParticipantPermissions {
	isCoach: boolean;
	frozen: boolean;
	canMove: boolean;
	canFreeEdit: boolean;
	canAnnotate: boolean;
	canChat: boolean;
	canEditName: boolean;
	moveVisibility: StudentMoveVisibility;
	canUseEngine: boolean;
	canUseOpeningsDb: boolean;
}

export interface LiveChapterProjection {
	id: string;
	sortOrder: number;
	title: string;
	startingFen: string;
	moveTree: MoveTreeState;
	coachNotes?: string;
}

export interface LiveChatMessage {
	id: string;
	actorId: string;
	displayName: string;
	roleInRoom: LiveRoleInRoom;
	text: string;
	createdAt: number;
}

export interface ProjectedRoomState {
	classroomId: string;
	joinCode: string;
	title: string;
	status: ClassroomStatus;
	visibility: ClassroomVisibility;
	settings: ClassroomSettings;
	globalFreeze: boolean;
	coachActiveChapterId: string;
	coachActiveNodeId: string;
	chapters: LiveChapterProjection[];
	chat: LiveChatMessage[];
	effectivePermissions: EffectiveParticipantPermissions;
	studentOverrides?: Record<string, ParticipantPermissionsOverride>;
	kickedParticipants?: Array<{ actorId: string; displayName: string }>;
}

export type ClientLiveFrame =
	| { type: 'ping'; clientTs: number }
	| { type: 'update_guest_name'; displayName: string }
	| { type: 'toggle_raise_hand' }
	| { type: 'send_chat'; text: string }
	| { type: 'select_chapter'; chapterId: string }
	| {
			type: 'add_live_chapter';
			title: string;
			mode: 'blank' | 'fen' | 'pgn';
			payload?: string;
	  }
	| { type: 'play_move'; chapterId: string; from: string; to: string; promotion?: PromotionPiece }
	| { type: 'navigate_node'; chapterId: string; nodeId: string }
	| { type: 'set_annotations'; chapterId: string; nodeId: string; annotations: BoardAnnotations }
	| {
			type: 'set_glyphs_or_comment';
			chapterId: string;
			nodeId: string;
			glyph?: MoveGlyph | null;
			evalGlyph?: EvalGlyph | null;
			nicheGlyph?: NicheGlyph | null;
			comment?: string | null;
			commentLabel?: string | null;
	  }
	| { type: 'free_edit_fen'; chapterId: string; fen: string; lastMoveUci?: string | null }
	| { type: 'update_room_settings'; settings: Partial<ClassroomSettings>; globalFreeze?: boolean }
	| {
			type: 'set_student_override';
			targetActorId: string;
			override: ParticipantPermissionsOverride | null;
			clearHand?: boolean;
	  }
	| { type: 'sync_everyone_to_coach' }
	| { type: 'sync_and_freeze'; freeze: boolean }
	| { type: 'coach_rename_participant'; targetActorId: string; displayName: string }
	| { type: 'kick_participant'; targetActorId: string; displayName?: string }
	| { type: 'unkick_participant'; targetActorId: string }
	| { type: 'delete_chat_message'; messageId: string }
	| { type: 'end_session' }
	| { type: 'reopen_session' };

export type ServerLiveFrame =
	| {
			type: 'welcome';
			classroomId: string;
			joinCode: string;
			self: LiveParticipant;
			participants: LiveParticipant[];
			state: ProjectedRoomState;
	  }
	| { type: 'room_state'; state: ProjectedRoomState }
	| { type: 'sync_pulse'; chapterId: string; nodeId: string; issuedAt: number }
	| { type: 'presence_sync'; participants: LiveParticipant[] }
	| { type: 'chat_message'; message: LiveChatMessage }
	| { type: 'kicked'; message: string }
	| { type: 'pong'; clientTs: number; serverTs: number }
	| { type: 'error'; code: string; message: string };
