import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { requireCoach } from '$lib/server/auth/guards';
import { getCoachAssignedHomeworkOverview } from '$lib/server/dashboard/queries';
import { getDb } from '$lib/server/db/client';

export const load: PageServerLoad = async ({ locals, platform }) => {
	if (!locals.user) {
		throw redirect(302, '/');
	}
	const coach = requireCoach(locals);
	const db = getDb(platform);
	const items = await getCoachAssignedHomeworkOverview(db, coach.id);
	return { items };
};
