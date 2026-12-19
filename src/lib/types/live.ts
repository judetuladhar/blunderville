export type LiveRoleInRoom = 'coach' | 'student' | 'guest';

export interface LiveParticipant {
	actorId: string;
	kind: 'user' | 'guest';
	roleInRoom: LiveRoleInRoom;
	displayName: string;
	connectedAt: number;
}

export interface LiveSocketAttachment extends LiveParticipant {
	classroomId: string;
	joinCode: string;
}

export type ClientLiveFrame =
	| { type: 'ping'; clientTs: number }
	| { type: 'update_guest_name'; displayName: string };

export type ServerLiveFrame =
	| {
			type: 'welcome';
			classroomId: string;
			joinCode: string;
			self: LiveParticipant;
			participants: LiveParticipant[];
	  }
	| { type: 'presence_sync'; participants: LiveParticipant[] }
	| { type: 'pong'; clientTs: number; serverTs: number }
	| { type: 'error'; code: string; message: string };
