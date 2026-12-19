import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getDb } from '$lib/server/db/client';
import {
	createUserFolder,
	deleteUserFolder,
	renameUserFolder,
	StudyServiceError
} from '$lib/server/studies/service';

export const POST: RequestHandler = async ({ request, locals, platform }) => {
	if (!locals.user) {
		throw error(401, 'Authentication required.');
	}
	let body: { name?: string } = {};
	try {
		body = (await request.json()) as typeof body;
	} catch {
		throw error(400, 'Invalid JSON body.');
	}

	try {
		const folder = await createUserFolder(getDb(platform), locals.user.id, body.name ?? '');
		return json({ folder }, { status: 201 });
	} catch (err) {
		if (err instanceof StudyServiceError) {
			return json({ message: err.message }, { status: err.status });
		}
		throw err;
	}
};

export const PATCH: RequestHandler = async ({ request, locals, platform }) => {
	if (!locals.user) {
		throw error(401, 'Authentication required.');
	}
	let body: { id?: string; name?: string } = {};
	try {
		body = (await request.json()) as typeof body;
	} catch {
		throw error(400, 'Invalid JSON body.');
	}

	try {
		const folder = await renameUserFolder(
			getDb(platform),
			locals.user.id,
			body.id ?? '',
			body.name ?? ''
		);
		return json({ folder });
	} catch (err) {
		if (err instanceof StudyServiceError) {
			return json({ message: err.message }, { status: err.status });
		}
		throw err;
	}
};

export const DELETE: RequestHandler = async ({ request, locals, platform }) => {
	if (!locals.user) {
		throw error(401, 'Authentication required.');
	}
	let body: { id?: string } = {};
	try {
		body = (await request.json()) as typeof body;
	} catch {
		throw error(400, 'Invalid JSON body.');
	}

	try {
		await deleteUserFolder(getDb(platform), locals.user.id, body.id ?? '');
		return json({ deleted: true });
	} catch (err) {
		if (err instanceof StudyServiceError) {
			return json({ message: err.message }, { status: err.status });
		}
		throw err;
	}
};
