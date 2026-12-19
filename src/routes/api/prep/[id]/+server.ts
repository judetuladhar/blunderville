import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireCoach } from '$lib/server/auth/guards';
import { getDb } from '$lib/server/db/client';
import { savePrepClassroomSnapshot, type SavePrepPayload } from '$lib/server/prep/service';
import { AuthServiceError } from '$lib/types/auth';

export const PUT: RequestHandler = async ({ params, request, locals, platform }) => {
	const actor = requireCoach(locals);
	const db = getDb(platform);

	let payload: SavePrepPayload;
	try {
		payload = (await request.json()) as SavePrepPayload;
	} catch {
		return json({ error: 'Invalid JSON request body.' }, { status: 400 });
	}

	try {
		const result = await savePrepClassroomSnapshot(db, params.id, actor, payload);
		return json(result);
	} catch (err) {
		if (err instanceof AuthServiceError) {
			return json({ error: err.message }, { status: err.status });
		}
		throw err;
	}
};
