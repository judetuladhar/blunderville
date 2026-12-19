import { error, redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { requireCoach } from '$lib/server/auth/guards';
import { getDb } from '$lib/server/db/client';
import { loadPrepClassroomBundle } from '$lib/server/prep/service';
import { AuthServiceError } from '$lib/types/auth';

export const load: PageServerLoad = async ({ params, locals, platform }) => {
	if (!locals.user) {
		throw redirect(302, '/');
	}
	const actor = requireCoach(locals);
	const db = getDb(platform);

	try {
		return await loadPrepClassroomBundle(db, params.id, actor);
	} catch (err) {
		if (err instanceof AuthServiceError) {
			throw error(err.status, err.message);
		}
		throw err;
	}
};
