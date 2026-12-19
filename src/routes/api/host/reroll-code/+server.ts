import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getDb } from '$lib/server/db/client';
import { generateUniqueJoinCode } from '$lib/server/rooms/joinCode';

export const POST: RequestHandler = async ({ locals, platform }) => {
	if (!locals.user) {
		return json({ error: 'Authentication required.' }, { status: 401 });
	}
	if (!locals.user.roles.isCoach && !locals.user.roles.isAdmin) {
		return json({ error: 'Coach privileges required.' }, { status: 403 });
	}

	const db = getDb(platform);
	const joinCode = await generateUniqueJoinCode(db);
	return json({ joinCode });
};
