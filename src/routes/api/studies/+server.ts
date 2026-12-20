import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getDb } from '$lib/server/db/client';
import {
	createSavedStudy,
	listUserFolders,
	listUserStudies,
	StudyServiceError
} from '$lib/server/studies/service';
import type { StudyChapter } from '$lib/types/studies';

export const GET: RequestHandler = async ({ locals, platform }) => {
	if (!locals.user) {
		throw error(401, 'Authentication required.');
	}
	const db = getDb(platform);
	const [collections, studies] = await Promise.all([
		listUserFolders(db, locals.user.id),
		listUserStudies(db, locals.user.id)
	]);
	return json({ collections, studies });
};

export const POST: RequestHandler = async ({ request, locals, platform }) => {
	if (!locals.user) {
		throw error(401, 'Authentication required.');
	}

	let body: {
		title?: string;
		description?: string;
		folderId?: string | null;
		collectionIds?: string[];
		isRecent?: boolean;
		chapters?: StudyChapter[];
	} = {};
	try {
		body = (await request.json()) as typeof body;
	} catch {
		throw error(400, 'Invalid JSON body.');
	}

	try {
		const study = await createSavedStudy(getDb(platform), locals.user.id, body);
		return json({ study }, { status: 201 });
	} catch (err) {
		if (err instanceof StudyServiceError) {
			return json({ message: err.message }, { status: err.status });
		}
		throw err;
	}
};
