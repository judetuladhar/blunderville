import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { getFriendsSummary } from '$lib/server/dashboard/queries';
import { getDb } from '$lib/server/db/client';

export const load: PageServerLoad = async ({ locals, platform }) => {
	if (!locals.user) {
		throw redirect(302, '/');
	}
	const db = getDb(platform);
	const friends = await getFriendsSummary(db, locals.user.id);
	return { friends };
};
