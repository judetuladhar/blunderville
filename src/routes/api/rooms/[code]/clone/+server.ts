import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getDb } from '$lib/server/db/client';
import { canAccessClassroom, resolveRoleInRoom } from '$lib/server/rooms/access';
import { resolveClassroomByJoinCode } from '$lib/server/rooms/joinCode';
import { cloneClassroomToStudy } from '$lib/server/rooms/notesAndClone';
import type { RoomActor } from '$lib/types/auth';
import type { ClassroomStatus } from '$lib/types/db';
import type { LiveChapterProjection } from '$lib/types/live';

export const POST: RequestHandler = async ({ params, locals, platform }) => {
	if (!locals.user) {
		throw error(401, 'Sign in to clone this classroom to your studies.');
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

	const roleInRoom = resolveRoleInRoom(classroom, actor);
	let liveStatus: ClassroomStatus | undefined;
	let liveProjectedChapters: LiveChapterProjection[] | undefined;

	const doNamespace = platform?.env?.CLASSROOM_DO;
	if (doNamespace && roleInRoom !== 'coach') {
		try {
			const stub = doNamespace.get(doNamespace.idFromName(classroom.id));
			const projUrl = new URL('https://classroom-do/projected-chapters');
			projUrl.searchParams.set('classroomId', classroom.id);
			projUrl.searchParams.set('actorId', actor.id);
			projUrl.searchParams.set('role', roleInRoom);
			const res = await stub.fetch(projUrl.toString());
			if (res.ok) {
				const data = (await res.json()) as {
					status: ClassroomStatus;
					chapters: LiveChapterProjection[];
				};
				liveStatus = data.status;
				liveProjectedChapters = data.chapters;
			}
		} catch {
			// Fall back to D1 clone masking
		}
	}

	const result = await cloneClassroomToStudy(db, classroom, locals.user.id, roleInRoom, {
		liveStatus,
		liveProjectedChapters
	});

	return json(result, { status: 201 });
};
