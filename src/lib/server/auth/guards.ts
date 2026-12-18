import { error } from '@sveltejs/kit';
import { queryFirst } from '$lib/server/db/client';
import type { RoomActor } from '$lib/types/auth';
import type { User } from '$lib/types/db';

export function requireUser(locals: App.Locals): User {
	if (!locals.user) {
		throw error(401, 'Authentication required.');
	}
	return locals.user;
}

export function requireCoach(locals: App.Locals): User {
	const user = requireUser(locals);
	if (!user.roles.isCoach && !user.roles.isAdmin) {
		throw error(403, 'Coach privileges required.');
	}
	return user;
}

export function requireAdmin(locals: App.Locals): User {
	const user = requireUser(locals);
	if (!user.roles.isAdmin) {
		throw error(403, 'Administrator privileges required.');
	}
	return user;
}

export async function canManageStudent(
	db: D1Database,
	actor: User,
	studentId: string
): Promise<boolean> {
	if (actor.roles.isAdmin) {
		return true;
	}
	if (!actor.roles.isCoach) {
		return false;
	}
	const link = await queryFirst<{ coach_id: string }>(
		db,
		`SELECT coach_id FROM coach_students WHERE coach_id = ? AND student_id = ?`,
		[actor.id, studentId]
	);
	return link !== null;
}

export function resolveRoomActor(locals: App.Locals): RoomActor | null {
	if (locals.user) {
		return {
			kind: 'user',
			id: locals.user.id,
			displayName: locals.user.displayName,
			isCoach: locals.user.roles.isCoach,
			isAdmin: locals.user.roles.isAdmin
		};
	}
	if (locals.guest) {
		return {
			kind: 'guest',
			id: locals.guest.guestId,
			displayName: locals.guest.displayName,
			isCoach: false,
			isAdmin: false
		};
	}
	return null;
}
