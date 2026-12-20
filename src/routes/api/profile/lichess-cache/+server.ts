import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getDb, mapUserRow, queryFirst } from '$lib/server/db/client';
import {
	getCachedRatingsSnapshot,
	saveValidatedLichessClientCache
} from '$lib/server/profile/ratings';
import type { UserRow } from '$lib/types/db';

export const POST: RequestHandler = async ({ request, locals, platform }) => {
	if (!locals.user) {
		throw error(401, 'Authentication required.');
	}

	let body: { username?: string; handle?: string; ratings?: unknown } = {};
	try {
		body = (await request.json()) as typeof body;
	} catch {
		throw error(400, 'Invalid JSON body.');
	}

	const username = typeof body.username === 'string' ? body.username.trim() : '';
	const handle = typeof body.handle === 'string' ? body.handle.trim() : '';
	if (!username || !handle) {
		throw error(400, 'Username and Lichess handle are required.');
	}

	const db = getDb(platform);
	const row = await queryFirst<UserRow>(db, `SELECT * FROM users WHERE username = ?`, [username]);
	if (!row) {
		throw error(404, 'Profile not found.');
	}

	const targetUser = mapUserRow(row);
	if (locals.user.id !== targetUser.id && !locals.user.roles.isAdmin) {
		throw error(403, 'You can only update your own Lichess rating cache.');
	}

	try {
		await saveValidatedLichessClientCache(db, targetUser, handle, body.ratings);
		const telemetry = await getCachedRatingsSnapshot(db, targetUser);
		return json({ ok: true, telemetry });
	} catch (err) {
		throw error(400, err instanceof Error ? err.message : 'Invalid Lichess cache payload.');
	}
};
