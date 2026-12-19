import { dev } from '$app/environment';
import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { resolveRoomActor } from '$lib/server/auth/guards';
import {
	createGuestIdentity,
	resolveAuthSecret,
	setGuestCookie,
	signGuestCookie
} from '$lib/server/auth/guest';
import { getDb } from '$lib/server/db/client';
import { projectStateForActor } from '$lib/server/do/classroomState';
import { hydrateRoomStateFromD1 } from '$lib/server/do/persistence';
import { canAccessClassroom, canEnterLockedClassroom, resolveRoleInRoom } from '$lib/server/rooms/access';
import { resolveClassroomByJoinCode } from '$lib/server/rooms/joinCode';
import { getLessonNote } from '$lib/server/rooms/notesAndClone';
import type { RoomActor } from '$lib/types/auth';
import { parseClassroomSettings } from '$lib/types/db';

export const load: PageServerLoad = async ({ params, platform, locals, cookies, url }) => {
	const db = getDb(platform);
	const classroom = await resolveClassroomByJoinCode(db, params.code);

	if (!classroom) {
		throw error(404, 'Classroom not found.');
	}

	let actor: RoomActor | null = resolveRoomActor(locals);
	if (!actor) {
		if (classroom.visibility === 'invite_only') {
			throw error(403, 'This classroom is invite-only.');
		}
		if (
			classroom.status === 'live' &&
			parseClassroomSettings(classroom.settings_json).roomLocked
		) {
			throw error(403, 'This classroom is currently locked by the coach.');
		}
		const guest = createGuestIdentity();
		const secret = resolveAuthSecret(platform, dev);
		const signed = await signGuestCookie(guest, secret);
		const isSecure = !dev && url.protocol === 'https:';
		setGuestCookie(cookies, signed, isSecure);

		actor = {
			kind: 'guest',
			id: guest.guestId,
			displayName: guest.displayName,
			isCoach: false,
			isAdmin: false
		};
	} else {
		const allowed = await canAccessClassroom(db, classroom, actor);
		if (!allowed) {
			throw error(403, 'This classroom is invite-only.');
		}
		const lockCheck = await canEnterLockedClassroom(
			db,
			classroom,
			actor,
			platform?.env?.CLASSROOM_DO
		);
		if (!lockCheck.allowed) {
			throw error(403, lockCheck.message);
		}
	}

	const roleInRoom = resolveRoleInRoom(classroom, actor);
	const hydrated = await hydrateRoomStateFromD1(db, classroom.id);
	if (!hydrated) {
		throw error(404, 'Classroom state could not be loaded.');
	}

	const initialState = projectStateForActor(hydrated, actor.id, roleInRoom);
	const initialNote =
		actor.kind === 'user' ? (await getLessonNote(db, classroom.id, actor.id)).contentMd : '';

	return {
		room: {
			id: classroom.id,
			title: classroom.title,
			description: classroom.description,
			joinCode: classroom.join_code ?? params.code.toUpperCase(),
			status: classroom.status,
			visibility: classroom.visibility
		},
		actor,
		roleInRoom,
		initialState,
		initialNote
	};
};
