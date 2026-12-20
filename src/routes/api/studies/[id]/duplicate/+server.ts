import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getDb } from '$lib/server/db/client';
import { duplicateUserStudy, StudyServiceError } from '$lib/server/studies/service';

export const POST: RequestHandler = async ({ params, locals, platform }) => {
	if (!locals.user) {
		throw error(401, 'Authentication required.');
	}
	try {
		const study = await duplicateUserStudy(getDb(platform), locals.user.id, params.id);
		return json({ study }, { status: 201 });
	} catch (err) {
		if (err instanceof StudyServiceError) {
			return json({ message: err.message }, { status: err.status });
		}
		throw err;
	}
};
