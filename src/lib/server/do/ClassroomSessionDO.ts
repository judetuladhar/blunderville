import { DurableObject } from 'cloudflare:workers';
import type { ClientLiveFrame, LiveRoleInRoom } from '$lib/types/live';
import {
	applyClientIntent,
	projectChaptersForActor,
	projectStateForActor,
	resolveEffectivePermissions,
	type ClassroomRoomState
} from './classroomState';
import {
	checkpointRoomStateToD1,
	loadOrHydrateRoomState,
	ROOM_STATE_STORAGE_KEY,
	type StorageAdapter
} from './persistence';
import {
	broadcastFrame,
	buildPresenceList,
	parseTrustedHeaders,
	readAttachment,
	sendFrame
} from './presence';

export interface ClassroomEnv {
	DB: D1Database;
	CLASSROOM_DO: DurableObjectNamespace;
	ASSETS: Fetcher;
	AUTH_SECRET?: string;
}

const CHECKPOINT_DEBOUNCE_MS = 8000;

/**
 * Stateful Durable Object representing a single live Blunderville classroom.
 * Uses the Cloudflare Workers WebSocket Hibernation API + D1 checkpointing.
 */
export class ClassroomSessionDO extends DurableObject<ClassroomEnv> {
	#storageAdapter(): StorageAdapter {
		return {
			get: <T>(key: string) => this.ctx.storage.get<T>(key),
			put: <T>(key: string, value: T) => this.ctx.storage.put(key, value)
		};
	}

	async #ensureState(classroomId: string): Promise<ClassroomRoomState | null> {
		return loadOrHydrateRoomState(this.env.DB, this.#storageAdapter(), classroomId);
	}

	#broadcastProjectedState(state: ClassroomRoomState): void {
		for (const sock of this.ctx.getWebSockets()) {
			const att = readAttachment(sock);
			if (!att) continue;
			sendFrame(sock, {
				type: 'room_state',
				state: projectStateForActor(state, att.actorId, att.roleInRoom)
			});
		}
	}

	async #scheduleOrFlushD1(
		state: ClassroomRoomState,
		persistNow: boolean,
		dirtyForD1: boolean
	): Promise<ClassroomRoomState> {
		if (persistNow) {
			return checkpointRoomStateToD1(this.env.DB, this.#storageAdapter(), state);
		}
		if (dirtyForD1) {
			const existingAlarm = await this.ctx.storage.getAlarm();
			if (existingAlarm === null) {
				await this.ctx.storage.setAlarm(Date.now() + CHECKPOINT_DEBOUNCE_MS);
			}
		}
		return state;
	}

	async fetch(request: Request): Promise<Response> {
		const url = new URL(request.url);

		if (request.method === 'GET' && url.pathname === '/health') {
			return Response.json({
				status: 'ok',
				object: 'ClassroomSessionDO',
				connections: this.ctx.getWebSockets().length
			});
		}

		if (request.method === 'GET' && url.pathname === '/permissions') {
			const classroomId = url.searchParams.get('classroomId') ?? '';
			const actorId = url.searchParams.get('actorId') ?? '';
			const role = (url.searchParams.get('role') ?? 'guest') as LiveRoleInRoom;
			const state = await this.#ensureState(classroomId);
			if (!state) {
				return new Response('Classroom not found', { status: 404 });
			}
			return Response.json(resolveEffectivePermissions(state, actorId, role));
		}

		if (request.method === 'GET' && url.pathname === '/projected-chapters') {
			const classroomId = url.searchParams.get('classroomId') ?? '';
			const actorId = url.searchParams.get('actorId') ?? '';
			const role = (url.searchParams.get('role') ?? 'student') as LiveRoleInRoom;
			const state = await this.#ensureState(classroomId);
			if (!state) {
				return new Response('Classroom not found', { status: 404 });
			}
			const perms = resolveEffectivePermissions(state, actorId, role);
			return Response.json({
				status: state.status,
				chapters: projectChaptersForActor(state.chapters, perms)
			});
		}

		if (request.headers.get('Upgrade')?.toLowerCase() === 'websocket') {
			const attachment = parseTrustedHeaders(request.headers);
			if (!attachment) {
				return new Response('Missing trusted actor headers.', { status: 400 });
			}

			const state = await this.#ensureState(attachment.classroomId);
			if (!state) {
				return new Response('Classroom not found.', { status: 404 });
			}

			const pair = new WebSocketPair();
			const [client, server] = Object.values(pair);

			server.serializeAttachment(attachment);
			this.ctx.acceptWebSocket(server);

			const sockets = this.ctx.getWebSockets();
			const participants = buildPresenceList(sockets, undefined, state);
			const selfParticipant =
				participants.find((p) => p.actorId === attachment.actorId) ?? {
					actorId: attachment.actorId,
					kind: attachment.kind,
					roleInRoom: attachment.roleInRoom,
					displayName: attachment.displayName,
					connectedAt: attachment.connectedAt,
					handRaised: false,
					frozen: false
				};

			sendFrame(server, {
				type: 'welcome',
				classroomId: attachment.classroomId,
				joinCode: attachment.joinCode,
				self: selfParticipant,
				participants,
				state: projectStateForActor(state, attachment.actorId, attachment.roleInRoom)
			});

			broadcastFrame(sockets, { type: 'presence_sync', participants }, server);

			return new Response(null, {
				status: 101,
				webSocket: client
			});
		}

		return new Response('Not Found', { status: 404 });
	}

	async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
		if (typeof message !== 'string') {
			return;
		}

		let parsed: Partial<ClientLiveFrame>;
		try {
			parsed = JSON.parse(message) as Partial<ClientLiveFrame>;
		} catch {
			sendFrame(ws, { type: 'error', code: 'BAD_JSON', message: 'Invalid message format.' });
			return;
		}

		if (parsed.type === 'ping') {
			const now = Date.now();
			const clientTs = typeof parsed.clientTs === 'number' ? parsed.clientTs : now;
			sendFrame(ws, { type: 'pong', clientTs, serverTs: now });
			return;
		}

		const att = readAttachment(ws);
		if (!att) {
			sendFrame(ws, { type: 'error', code: 'UNAUTHORIZED', message: 'Missing actor identity.' });
			return;
		}

		const state = await this.#ensureState(att.classroomId);
		if (!state) {
			sendFrame(ws, { type: 'error', code: 'NOT_FOUND', message: 'Classroom not found.' });
			return;
		}

		const sockets = this.ctx.getWebSockets();

		if (parsed.type === 'update_guest_name') {
			const perms = resolveEffectivePermissions(state, att.actorId, att.roleInRoom);
			if (att.kind !== 'guest') {
				sendFrame(ws, {
					type: 'error',
					code: 'FORBIDDEN',
					message: 'Only guests can rename inline here.'
				});
				return;
			}
			if (!perms.canEditName) {
				sendFrame(ws, {
					type: 'error',
					code: 'FORBIDDEN',
					message: 'Name editing is currently disabled.'
				});
				return;
			}
			const nextName =
				typeof parsed.displayName === 'string' ? parsed.displayName.trim().slice(0, 32) : '';
			if (!nextName) {
				sendFrame(ws, {
					type: 'error',
					code: 'INVALID_NAME',
					message: 'Display name cannot be empty.'
				});
				return;
			}
			for (const sock of sockets) {
				const sockAtt = readAttachment(sock);
				if (sockAtt && sockAtt.actorId === att.actorId) {
					sock.serializeAttachment({ ...sockAtt, displayName: nextName });
				}
			}
			broadcastFrame(sockets, {
				type: 'presence_sync',
				participants: buildPresenceList(sockets, undefined, state)
			});
			return;
		}

		const result = applyClientIntent(state, att, parsed as ClientLiveFrame);
		if (result.error) {
			sendFrame(ws, {
				type: 'error',
				code: result.error.code,
				message: result.error.message
			});
			return;
		}

		let nextState = result.state;
		if (result.changed) {
			await this.ctx.storage.put(ROOM_STATE_STORAGE_KEY, nextState);
			nextState = await this.#scheduleOrFlushD1(
				nextState,
				result.persistToD1Now,
				result.dirtyForD1
			);
		}

		if (result.broadcastPresence) {
			broadcastFrame(sockets, {
				type: 'presence_sync',
				participants: buildPresenceList(sockets, undefined, nextState)
			});
		}

		if (result.chatMessage) {
			broadcastFrame(sockets, { type: 'chat_message', message: result.chatMessage });
		}

		if (result.syncPulse) {
			broadcastFrame(sockets, {
				type: 'sync_pulse',
				chapterId: result.syncPulse.chapterId,
				nodeId: result.syncPulse.nodeId,
				issuedAt: Date.now()
			});
		}

		if (result.broadcastState) {
			this.#broadcastProjectedState(nextState);
		}
	}

	async alarm(): Promise<void> {
		const cached = await this.ctx.storage.get<ClassroomRoomState>(ROOM_STATE_STORAGE_KEY);
		if (cached?.dirty) {
			await checkpointRoomStateToD1(this.env.DB, this.#storageAdapter(), cached);
		}
	}

	async #handleDisconnect(ws: WebSocket): Promise<void> {
		const att = readAttachment(ws);
		const sockets = this.ctx.getWebSockets();
		const remaining = sockets.filter((s) => s !== ws);

		let state: ClassroomRoomState | null = null;
		if (att) {
			state = (await this.ctx.storage.get<ClassroomRoomState>(ROOM_STATE_STORAGE_KEY)) ?? null;
		}

		broadcastFrame(
			sockets,
			{ type: 'presence_sync', participants: buildPresenceList(sockets, ws, state) },
			ws
		);

		if (remaining.length === 0 && state?.dirty) {
			await checkpointRoomStateToD1(this.env.DB, this.#storageAdapter(), state);
		}
	}

	async webSocketClose(
		ws: WebSocket,
		code: number,
		reason: string,
		_wasClean: boolean
	): Promise<void> {
		try {
			ws.close(code, reason);
		} catch {
			// Ignore already-closed socket
		}
		await this.#handleDisconnect(ws);
	}

	async webSocketError(ws: WebSocket, _error: unknown): Promise<void> {
		try {
			ws.close(1011, 'WebSocket error');
		} catch {
			// Ignore already-closed socket
		}
		await this.#handleDisconnect(ws);
	}
}
