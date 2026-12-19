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
import { canAccessClassroom, resolveRoleInRoom } from '$lib/server/rooms/access';
import { resolveClassroomByJoinCode } from '$lib/server/rooms/joinCode';
import type { RoomActor } from '$lib/types/auth';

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
	}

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
		roleInRoom: resolveRoleInRoom(classroom, actor)
	};
};
