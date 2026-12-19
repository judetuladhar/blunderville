import type {
	ClientLiveFrame,
	LiveParticipant,
	LiveRoleInRoom,
	LiveSocketAttachment,
	ServerLiveFrame
} from '$lib/types/live';
import type { ClassroomRoomState } from './classroomState';

export const HEADER_CLASSROOM_ID = 'x-bv-classroom-id';
export const HEADER_JOIN_CODE = 'x-bv-join-code';
export const HEADER_ACTOR_ID = 'x-bv-actor-id';
export const HEADER_ACTOR_KIND = 'x-bv-actor-kind';
export const HEADER_ROLE_IN_ROOM = 'x-bv-role-in-room';
export const HEADER_DISPLAY_NAME = 'x-bv-display-name';

export const TRUSTED_HEADER_NAMES = [
	HEADER_CLASSROOM_ID,
	HEADER_JOIN_CODE,
	HEADER_ACTOR_ID,
	HEADER_ACTOR_KIND,
	HEADER_ROLE_IN_ROOM,
	HEADER_DISPLAY_NAME
] as const;

export interface HibernatingSocket {
	send(data: string): void;
	close(code?: number, reason?: string): void;
	serializeAttachment(value: unknown): void;
	deserializeAttachment(): unknown;
}

const ROLE_PRIORITY: Record<LiveRoleInRoom, number> = {
	coach: 0,
	student: 1,
	guest: 2
};

export function parseTrustedHeaders(
	headers: Headers,
	now = Date.now()
): LiveSocketAttachment | null {
	const classroomId = headers.get(HEADER_CLASSROOM_ID)?.trim() ?? '';
	const joinCode = headers.get(HEADER_JOIN_CODE)?.trim() ?? '';
	const actorId = headers.get(HEADER_ACTOR_ID)?.trim() ?? '';
	const kind = headers.get(HEADER_ACTOR_KIND)?.trim();
	const roleInRoom = headers.get(HEADER_ROLE_IN_ROOM)?.trim();
	const rawName = headers.get(HEADER_DISPLAY_NAME) ?? '';

	if (!classroomId || !joinCode || !actorId) {
		return null;
	}
	if (kind !== 'user' && kind !== 'guest') {
		return null;
	}
	if (roleInRoom !== 'coach' && roleInRoom !== 'student' && roleInRoom !== 'guest') {
		return null;
	}

	let displayName = '';
	try {
		displayName = decodeURIComponent(rawName).trim().slice(0, 32);
	} catch {
		displayName = rawName.trim().slice(0, 32);
	}
	if (!displayName) {
		return null;
	}

	return {
		classroomId,
		joinCode,
		actorId,
		kind,
		roleInRoom,
		displayName,
		connectedAt: now
	};
}

export function readAttachment(ws: HibernatingSocket): LiveSocketAttachment | null {
	const raw = ws.deserializeAttachment() as Partial<LiveSocketAttachment> | null | undefined;
	if (!raw || typeof raw.actorId !== 'string' || typeof raw.displayName !== 'string') {
		return null;
	}
	if (raw.kind !== 'user' && raw.kind !== 'guest') {
		return null;
	}
	if (raw.roleInRoom !== 'coach' && raw.roleInRoom !== 'student' && raw.roleInRoom !== 'guest') {
		return null;
	}
	return {
		classroomId: String(raw.classroomId ?? ''),
		joinCode: String(raw.joinCode ?? ''),
		actorId: raw.actorId,
		kind: raw.kind,
		roleInRoom: raw.roleInRoom,
		displayName: raw.displayName,
		connectedAt: typeof raw.connectedAt === 'number' ? raw.connectedAt : Date.now()
	};
}

export function buildPresenceList(
	sockets: readonly HibernatingSocket[],
	exclude?: HibernatingSocket,
	roomState?: ClassroomRoomState | null
): LiveParticipant[] {
	const byActor = new Map<string, LiveParticipant>();

	for (const sock of sockets) {
		if (exclude && sock === exclude) {
			continue;
		}
		const att = readAttachment(sock);
		if (!att) {
			continue;
		}
		const existing = byActor.get(att.actorId);
		const isCoach = att.roleInRoom === 'coach';
		const displayName = roomState?.participantNameOverrides?.[att.actorId] ?? att.displayName;
		const handRaised = !isCoach && Boolean(roomState?.handsRaised[att.actorId]);
		const frozen =
			!isCoach &&
			Boolean(roomState && (roomState.globalFreeze || roomState.studentOverrides[att.actorId]?.frozen));

		if (!existing) {
			byActor.set(att.actorId, {
				actorId: att.actorId,
				kind: att.kind,
				roleInRoom: att.roleInRoom,
				displayName,
				connectedAt: att.connectedAt,
				handRaised,
				frozen
			});
		} else {
			existing.connectedAt = Math.min(existing.connectedAt, att.connectedAt);
			existing.displayName = displayName;
			existing.handRaised = handRaised;
			existing.frozen = frozen;
		}
	}

	return Array.from(byActor.values()).sort((a, b) => {
		const roleDiff = ROLE_PRIORITY[a.roleInRoom] - ROLE_PRIORITY[b.roleInRoom];
		if (roleDiff !== 0) {
			return roleDiff;
		}
		return a.connectedAt - b.connectedAt;
	});
}

export function sendFrame(ws: HibernatingSocket, frame: ServerLiveFrame): void {
	try {
		ws.send(JSON.stringify(frame));
	} catch {
		// Socket may already be closing
	}
}

export function broadcastFrame(
	sockets: readonly HibernatingSocket[],
	frame: ServerLiveFrame,
	exclude?: HibernatingSocket
): void {
	const encoded = JSON.stringify(frame);
	for (const sock of sockets) {
		if (exclude && sock === exclude) {
			continue;
		}
		try {
			sock.send(encoded);
		} catch {
			// Ignore individual dead sockets during broadcast
		}
	}
}

export function handleClientMessage(
	ws: HibernatingSocket,
	rawMessage: string | ArrayBuffer,
	allSockets: readonly HibernatingSocket[],
	now = Date.now()
): void {
	if (typeof rawMessage !== 'string') {
		return;
	}

	let parsed: Partial<ClientLiveFrame>;
	try {
		parsed = JSON.parse(rawMessage) as Partial<ClientLiveFrame>;
	} catch {
		sendFrame(ws, { type: 'error', code: 'BAD_JSON', message: 'Invalid message format.' });
		return;
	}

	if (parsed.type === 'ping') {
		const clientTs = typeof parsed.clientTs === 'number' ? parsed.clientTs : now;
		sendFrame(ws, { type: 'pong', clientTs, serverTs: now });
		return;
	}

	if (parsed.type === 'update_guest_name') {
		const current = readAttachment(ws);
		if (!current || current.kind !== 'guest') {
			sendFrame(ws, {
				type: 'error',
				code: 'FORBIDDEN',
				message: 'Only guests can rename inline here.'
			});
			return;
		}

		const nextName = typeof parsed.displayName === 'string' ? parsed.displayName.trim().slice(0, 32) : '';
		if (!nextName) {
			sendFrame(ws, {
				type: 'error',
				code: 'INVALID_NAME',
				message: 'Display name cannot be empty.'
			});
			return;
		}

		for (const sock of allSockets) {
			const att = readAttachment(sock);
			if (att && att.actorId === current.actorId) {
				sock.serializeAttachment({ ...att, displayName: nextName });
			}
		}

		broadcastFrame(allSockets, {
			type: 'presence_sync',
			participants: buildPresenceList(allSockets)
		});
		return;
	}

	sendFrame(ws, { type: 'error', code: 'UNKNOWN_FRAME', message: 'Unsupported message type.' });
}
