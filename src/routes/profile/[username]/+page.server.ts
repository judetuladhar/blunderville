import { error, redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { getDb } from '$lib/server/db/client';
import { loadPublicProfileByUsername } from '$lib/server/profile/service';

export const load: PageServerLoad = async ({ params, locals, platform }) => {
	if (!locals.user) {
		throw redirect(302, '/');
	}

	const db = getDb(platform);
	const profile = await loadPublicProfileByUsername(db, params.username);
	if (!profile) {
		throw error(404, 'Player profile not found.');
	}

	const isSelf = locals.user.id === profile.id;
	const canRefresh = isSelf || locals.user.roles.isCoach || locals.user.roles.isAdmin;
	const canPersistLichessCache = isSelf || locals.user.roles.isAdmin;

	return {
		profile,
		isSelf,
		canRefresh,
		canPersistLichessCache
	};
};
