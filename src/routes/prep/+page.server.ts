import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { requireCoach } from '$lib/server/auth/guards';
import { getDb } from '$lib/server/db/client';
import {
	createPreparedClassroom,
	deletePreparedClassroom,
	listCoachPreparedClassrooms
} from '$lib/server/prep/service';
import { AuthServiceError } from '$lib/types/auth';

export const load: PageServerLoad = async ({ locals, platform }) => {
	if (!locals.user) {
		throw redirect(302, '/');
	}
	const actor = requireCoach(locals);
	const db = getDb(platform);
	const classrooms = await listCoachPreparedClassrooms(db, actor.id);

	return {
		user: actor,
		classrooms
	};
};

export const actions: Actions = {
	create: async ({ request, locals, platform }) => {
		if (!locals.user) {
			throw redirect(302, '/');
		}
		const actor = requireCoach(locals);
		const db = getDb(platform);
		const formData = await request.formData();

		const title = String(formData.get('title') ?? '');
		const description = String(formData.get('description') ?? '');

		try {
			const { classroomId } = await createPreparedClassroom(db, actor.id, title, description);
			throw redirect(303, `/prep/${classroomId}`);
		} catch (err) {
			if (err instanceof AuthServiceError) {
				return fail(err.status, { error: err.message, title, description });
			}
			throw err;
		}
	},

	delete: async ({ request, locals, platform }) => {
		if (!locals.user) {
			throw redirect(302, '/');
		}
		const actor = requireCoach(locals);
		const db = getDb(platform);
		const formData = await request.formData();
		const classroomId = String(formData.get('classroomId') ?? '').trim();

		try {
			await deletePreparedClassroom(db, classroomId, actor);
			return { deleted: classroomId };
		} catch (err) {
			if (err instanceof AuthServiceError) {
				return fail(err.status, { error: err.message });
			}
			throw err;
		}
	}
};
