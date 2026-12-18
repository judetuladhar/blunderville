import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { requireCoach } from '$lib/server/auth/guards';
import { getCoachClassrooms } from '$lib/server/dashboard/queries';
import { getDb } from '$lib/server/db/client';

export const load: PageServerLoad = async ({ locals, platform, url }) => {
	if (!locals.user) {
		throw redirect(302, '/');
	}
	const coach = requireCoach(locals);
	const db = getDb(platform);
	const classrooms = await getCoachClassrooms(db, coach.id);
	const selectedId = url.searchParams.get('classroom');
	const selected = classrooms.find((c) => c.id === selectedId) ?? classrooms[0] ?? null;

	return {
		classrooms,
		selected
	};
};
