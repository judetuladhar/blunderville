import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getDb } from '$lib/server/db/client';
import { canAccessClassroom } from '$lib/server/rooms/access';
import { resolveClassroomByJoinCode } from '$lib/server/rooms/joinCode';
import { getLessonNote, saveLessonNote } from '$lib/server/rooms/notesAndClone';
import type { RoomActor } from '$lib/types/auth';

export const GET: RequestHandler = async ({ params, locals, platform }) => {
	if (!locals.user) {
		throw error(401, 'Sign in to load synced lesson notes.');
	}

	const db = getDb(platform);
	const classroom = await resolveClassroomByJoinCode(db, params.code);
	if (!classroom) {
		throw error(404, 'Classroom not found.');
	}

	const actor: RoomActor = {
		kind: 'user',
		id: locals.user.id,
		displayName: locals.user.displayName,
		isCoach: locals.user.roles.isCoach,
		isAdmin: locals.user.roles.isAdmin
	};
	if (!(await canAccessClassroom(db, classroom, actor))) {
		throw error(403, 'Classroom access denied.');
	}

	const note = await getLessonNote(db, classroom.id, locals.user.id);
	return json(note);
};

export const PUT: RequestHandler = async ({ params, request, locals, platform }) => {
	if (!locals.user) {
		throw error(401, 'Sign in to save lesson notes.');
	}

	const db = getDb(platform);
	const classroom = await resolveClassroomByJoinCode(db, params.code);
	if (!classroom) {
		throw error(404, 'Classroom not found.');
	}

	const actor: RoomActor = {
		kind: 'user',
		id: locals.user.id,
		displayName: locals.user.displayName,
		isCoach: locals.user.roles.isCoach,
		isAdmin: locals.user.roles.isAdmin
	};
	if (!(await canAccessClassroom(db, classroom, actor))) {
		throw error(403, 'Classroom access denied.');
	}

	let body: { contentMd?: string } = {};
	try {
		body = (await request.json()) as typeof body;
	} catch {
		throw error(400, 'Invalid JSON body.');
	}

	const saved = await saveLessonNote(
		db,
		classroom.id,
		locals.user.id,
		typeof body.contentMd === 'string' ? body.contentMd : ''
	);
	return json(saved);
};
