import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { getDb } from '$lib/server/db/client';
import { listUserFolders, listUserStudies } from '$lib/server/studies/service';

export const load: PageServerLoad = async ({ locals, platform }) => {
	if (!locals.user) {
		throw redirect(302, '/');
	}
	const db = getDb(platform);
	const [collections, studies] = await Promise.all([
		listUserFolders(db, locals.user.id),
		listUserStudies(db, locals.user.id)
	]);

	return {
		user: locals.user,
		collections,
		studies
	};
};
