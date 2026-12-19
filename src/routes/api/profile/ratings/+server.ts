import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getDb, mapUserRow, queryFirst } from '$lib/server/db/client';
import { syncExternalRatingsForUser } from '$lib/server/profile/ratings';
import type { User, UserRow } from '$lib/types/db';

export const POST: RequestHandler = async ({ request, locals, platform }) => {
	if (!locals.user) {
		throw error(401, 'Authentication required.');
	}

	let body: { username?: string } = {};
	try {
		body = (await request.json()) as typeof body;
	} catch {
		body = {};
	}

	const db = getDb(platform);
	let targetUser: User = locals.user;

	const requestedUsername = body.username?.trim();
	if (requestedUsername && requestedUsername.toLowerCase() !== locals.user.username.toLowerCase()) {
		if (!locals.user.roles.isCoach && !locals.user.roles.isAdmin) {
			throw error(403, 'Only coaches or administrators can refresh another user ratings.');
		}
		const row = await queryFirst<UserRow>(db, `SELECT * FROM users WHERE username = ?`, [
			requestedUsername
		]);
		if (!row) {
			throw error(404, 'User not found.');
		}
		targetUser = mapUserRow(row);
	}

	const telemetry = await syncExternalRatingsForUser(db, targetUser, { force: true });
	return json({ telemetry });
};
