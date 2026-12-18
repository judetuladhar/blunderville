import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { requireCoach } from '$lib/server/auth/guards';

export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.user) {
		throw redirect(302, '/');
	}
	return { user: requireCoach(locals) };
};
