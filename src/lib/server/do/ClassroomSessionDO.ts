import { DurableObject } from 'cloudflare:workers';
import {
	broadcastFrame,
	buildPresenceList,
	handleClientMessage,
	parseTrustedHeaders,
	sendFrame
} from './presence';

export interface ClassroomEnv {
	DB: D1Database;
	CLASSROOM_DO: DurableObjectNamespace;
	ASSETS: Fetcher;
	AUTH_SECRET?: string;
}

/**
 * Stateful Durable Object representing a single live Blunderville classroom.
 * Uses the Cloudflare Workers WebSocket Hibernation API.
 */
export class ClassroomSessionDO extends DurableObject<ClassroomEnv> {
	async fetch(request: Request): Promise<Response> {
		const url = new URL(request.url);

		if (request.method === 'GET' && url.pathname === '/health') {
			return Response.json({
				status: 'ok',
				object: 'ClassroomSessionDO',
				connections: this.ctx.getWebSockets().length
			});
		}

		if (request.headers.get('Upgrade')?.toLowerCase() === 'websocket') {
			const attachment = parseTrustedHeaders(request.headers);
			if (!attachment) {
				return new Response('Missing trusted actor headers.', { status: 400 });
			}

			const pair = new WebSocketPair();
			const [client, server] = Object.values(pair);

			server.serializeAttachment(attachment);
			this.ctx.acceptWebSocket(server);

			const sockets = this.ctx.getWebSockets();
			const participants = buildPresenceList(sockets);

			sendFrame(server, {
				type: 'welcome',
				classroomId: attachment.classroomId,
				joinCode: attachment.joinCode,
				self: {
					actorId: attachment.actorId,
					kind: attachment.kind,
					roleInRoom: attachment.roleInRoom,
					displayName: attachment.displayName,
					connectedAt: attachment.connectedAt
				},
				participants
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
		handleClientMessage(ws, message, this.ctx.getWebSockets());
	}

	async webSocketClose(ws: WebSocket, code: number, reason: string, _wasClean: boolean): Promise<void> {
		try {
			ws.close(code, reason);
		} catch {
			// Ignore already-closed socket
		}
		const sockets = this.ctx.getWebSockets();
		broadcastFrame(
			sockets,
			{ type: 'presence_sync', participants: buildPresenceList(sockets, ws) },
			ws
		);
	}

	async webSocketError(ws: WebSocket, _error: unknown): Promise<void> {
		try {
			ws.close(1011, 'WebSocket error');
		} catch {
			// Ignore already-closed socket
		}
		const sockets = this.ctx.getWebSockets();
		broadcastFrame(
			sockets,
			{ type: 'presence_sync', participants: buildPresenceList(sockets, ws) },
			ws
		);
	}
}
