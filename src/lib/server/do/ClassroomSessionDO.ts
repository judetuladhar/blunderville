import { DurableObject } from 'cloudflare:workers';

export interface ClassroomEnv {
	DB: D1Database;
	CLASSROOM_DO: DurableObjectNamespace;
	ASSETS: Fetcher;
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
			const pair = new WebSocketPair();
			const [client, server] = Object.values(pair);

			this.ctx.acceptWebSocket(server);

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

		if (message === 'ping') {
			ws.send('pong');
			return;
		}

		ws.send(JSON.stringify({ type: 'ack', receivedAt: Date.now() }));
	}

	async webSocketClose(ws: WebSocket, code: number, reason: string, _wasClean: boolean): Promise<void> {
		ws.close(code, reason);
	}

	async webSocketError(ws: WebSocket, _error: unknown): Promise<void> {
		ws.close(1011, 'WebSocket error');
	}
}
