import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getDb } from '$lib/server/db/client';
import {
	clearRecentStudies,
	StudyServiceError,
	upsertRecentStudy
} from '$lib/server/studies/service';
import type { StudyChapter } from '$lib/types/studies';

export const POST: RequestHandler = async ({ request, locals, platform }) => {
	if (!locals.user) {
		throw error(401, 'Authentication required.');
	}
	let body: { id?: string | null; title?: string; chapters?: StudyChapter[] } = {};
	try {
		body = (await request.json()) as typeof body;
	} catch {
		throw error(400, 'Invalid JSON body.');
	}

	try {
		const study = await upsertRecentStudy(getDb(platform), locals.user.id, {
			id: body.id ?? null,
			title: body.title,
			chapters: Array.isArray(body.chapters) ? body.chapters : []
		});
		return json({ study });
	} catch (err) {
		if (err instanceof StudyServiceError) {
			return json({ message: err.message }, { status: err.status });
		}
		throw err;
	}
};

export const DELETE: RequestHandler = async ({ locals, platform }) => {
	if (!locals.user) {
		throw error(401, 'Authentication required.');
	}
	await clearRecentStudies(getDb(platform), locals.user.id);
	return json({ cleared: true });
};
