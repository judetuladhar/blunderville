import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getDb } from '$lib/server/db/client';
import {
	deleteSavedStudy,
	getSavedStudyForUser,
	setStudyCollections,
	StudyServiceError,
	updateSavedStudy
} from '$lib/server/studies/service';
import type { StudyChapter } from '$lib/types/studies';

export const GET: RequestHandler = async ({ params, locals, platform }) => {
	if (!locals.user) {
		throw error(401, 'Authentication required.');
	}
	const study = await getSavedStudyForUser(getDb(platform), locals.user.id, params.id);
	if (!study) {
		throw error(404, 'Study not found.');
	}
	return json({ study });
};

export const PUT: RequestHandler = async ({ params, request, locals, platform }) => {
	if (!locals.user) {
		throw error(401, 'Authentication required.');
	}

	let body: {
		title?: string;
		description?: string;
		folderId?: string | null;
		collectionIds?: string[];
		chapters?: StudyChapter[];
	} = {};
	try {
		body = (await request.json()) as typeof body;
	} catch {
		throw error(400, 'Invalid JSON body.');
	}

	try {
		const db = getDb(platform);
		if (Array.isArray(body.collectionIds) && body.title === undefined && body.chapters === undefined) {
			const collectionIds = await setStudyCollections(
				db,
				locals.user.id,
				params.id,
				body.collectionIds
			);
			return json({ collectionIds });
		}

		const study = await updateSavedStudy(db, locals.user.id, params.id, {
			title: typeof body.title === 'string' ? body.title : '',
			description: typeof body.description === 'string' ? body.description : '',
			folderId: typeof body.folderId === 'string' ? body.folderId : null,
			collectionIds: Array.isArray(body.collectionIds) ? body.collectionIds : undefined,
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

export const DELETE: RequestHandler = async ({ params, locals, platform }) => {
	if (!locals.user) {
		throw error(401, 'Authentication required.');
	}
	try {
		await deleteSavedStudy(getDb(platform), locals.user.id, params.id);
		return json({ deleted: true });
	} catch (err) {
		if (err instanceof StudyServiceError) {
			return json({ message: err.message }, { status: err.status });
		}
		throw err;
	}
};
