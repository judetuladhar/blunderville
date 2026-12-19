import { dev } from '$app/environment';
import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { resolveRoomActor } from '$lib/server/auth/guards';
import {
	HEADER_ACTOR_ID,
	HEADER_ACTOR_KIND,
	HEADER_CLASSROOM_ID,
	HEADER_DISPLAY_NAME,
	HEADER_JOIN_CODE,
	HEADER_ROLE_IN_ROOM
} from '$lib/server/do/presence';
import { getDb } from '$lib/server/db/client';
import { canAccessClassroom, canEnterLockedClassroom, resolveRoleInRoom } from '$lib/server/rooms/access';
import { resolveClassroomByJoinCode } from '$lib/server/rooms/joinCode';

const PASSTHROUGH_WS_HEADERS = [
	'upgrade',
	'connection',
	'sec-websocket-key',
	'sec-websocket-version',
	'sec-websocket-protocol',
	'sec-websocket-extensions'
] as const;

export const GET: RequestHandler = async ({ params, request, locals, platform, url }) => {
	if (url.searchParams.get('probe') === '1') {
		if (dev || !platform?.env?.CLASSROOM_DO) {
			return json(
				{
					code: 'DO_UNAVAILABLE_IN_VITE_DEV',
					message: 'Durable Object WebSockets require npm run preview (wrangler dev on http://localhost:8787).'
				},
				{ status: 501 }
			);
		}
		return json({ ok: true });
	}

	const upgradeHeader = request.headers.get('Upgrade');
	if (!upgradeHeader || upgradeHeader.toLowerCase() !== 'websocket') {
		return new Response('Expected Upgrade: websocket', {
			status: 426,
			headers: { Upgrade: 'websocket' }
		});
	}

	const db = getDb(platform);
	const classroom = await resolveClassroomByJoinCode(db, params.code);
	if (!classroom) {
		throw error(404, 'Classroom not found.');
	}

	const actor = resolveRoomActor(locals);
	if (!actor) {
		throw error(401, 'Room actor identity required.');
	}

	const allowed = await canAccessClassroom(db, classroom, actor);
	if (!allowed) {
		throw error(403, 'This classroom is invite-only.');
	}

	const lockCheck = await canEnterLockedClassroom(
		db,
		classroom,
		actor,
		platform?.env?.CLASSROOM_DO
	);
	if (!lockCheck.allowed) {
		throw error(403, lockCheck.message);
	}

	const doNamespace = platform?.env?.CLASSROOM_DO;
	if (!doNamespace) {
		return json(
			{
				code: 'DO_UNAVAILABLE_IN_VITE_DEV',
				message: 'Durable Object WebSockets require npm run preview (wrangler dev).'
			},
			{ status: 501 }
		);
	}

	const headers = new Headers();
	for (const name of PASSTHROUGH_WS_HEADERS) {
		const value = request.headers.get(name);
		if (value) {
			headers.set(name, value);
		}
	}

	const joinCode = classroom.join_code ?? params.code.toUpperCase();
	headers.set(HEADER_CLASSROOM_ID, classroom.id);
	headers.set(HEADER_JOIN_CODE, joinCode);
	headers.set(HEADER_ACTOR_ID, actor.id);
	headers.set(HEADER_ACTOR_KIND, actor.kind);
	headers.set(HEADER_ROLE_IN_ROOM, resolveRoleInRoom(classroom, actor));
	headers.set(HEADER_DISPLAY_NAME, encodeURIComponent(actor.displayName));

	const doRequest = new Request('https://classroom-do/connect', {
		method: 'GET',
		headers
	});

	try {
		const stub = doNamespace.get(doNamespace.idFromName(classroom.id));
		return await stub.fetch(doRequest);
	} catch (err) {
		const errMsg = err instanceof Error ? err.message : String(err);
		if (dev || errMsg.toLowerCase().includes('websocket') || errMsg.toLowerCase().includes('upgrade')) {
			return json(
				{
					code: 'DO_UNAVAILABLE_IN_VITE_DEV',
					message: 'Durable Object WebSockets require npm run preview (wrangler dev on http://localhost:8787).'
				},
				{ status: 501 }
			);
		}
		throw err;
	}
};
