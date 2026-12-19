import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { getDb } from '$lib/server/db/client';
import {
	getSavedStudyForUser,
	listUserFolders,
	listUserStudies
} from '$lib/server/studies/service';

export const load: PageServerLoad = async ({ locals, platform, url }) => {
	if (!locals.user) {
		throw redirect(302, '/');
	}

	const db = getDb(platform);
	const [folders, studies] = await Promise.all([
		listUserFolders(db, locals.user.id),
		listUserStudies(db, locals.user.id)
	]);

	const studyParam = url.searchParams.get('study')?.trim();
	const initialStudy = studyParam
		? await getSavedStudyForUser(db, locals.user.id, studyParam)
		: null;

	return {
		user: locals.user,
		folders,
		studies,
		initialStudy
	};
};
