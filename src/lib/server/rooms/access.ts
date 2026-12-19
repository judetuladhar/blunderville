import { queryFirst } from '$lib/server/db/client';
import type { RoomActor } from '$lib/types/auth';
import { parseClassroomSettings, type ClassroomRow } from '$lib/types/db';
import type { LiveRoleInRoom } from '$lib/types/live';

export function resolveRoleInRoom(classroom: ClassroomRow, actor: RoomActor): LiveRoleInRoom {
	if (actor.kind === 'guest') {
		return 'guest';
	}
	if (classroom.coach_id === actor.id || actor.isAdmin) {
		return 'coach';
	}
	return 'student';
}

/**
 * Enforces room visibility rules:
 * - 'public': any authenticated user or verified guest holding the join code.
 * - 'invite_only': owning coach, admin, or authenticated user with an active invite,
 *   prior attendance history, or coach_students relationship with the room's coach.
 */
export async function canAccessClassroom(
	db: D1Database,
	classroom: ClassroomRow,
	actor: RoomActor
): Promise<boolean> {
	if (classroom.visibility === 'public') {
		return true;
	}

	if (actor.kind === 'guest') {
		return false;
	}

	if (classroom.coach_id === actor.id || actor.isAdmin) {
		return true;
	}

	const invite = await queryFirst<{ classroom_id: string }>(
		db,
		`SELECT classroom_id FROM classroom_invites
		 WHERE classroom_id = ? AND student_id = ? AND status <> 'dismissed'`,
		[classroom.id, actor.id]
	);
	if (invite) {
		return true;
	}

	const history = await queryFirst<{ classroom_id: string }>(
		db,
		`SELECT classroom_id FROM classroom_participants_history
		 WHERE classroom_id = ? AND user_id = ?`,
		[classroom.id, actor.id]
	);
	if (history) {
		return true;
	}

	const coachLink = await queryFirst<{ coach_id: string }>(
		db,
		`SELECT coach_id FROM coach_students WHERE coach_id = ? AND student_id = ?`,
		[classroom.coach_id, actor.id]
	);
	return coachLink !== null;
}

export type LockCheckResult =
	| { allowed: true }
	| { allowed: false; reason: 'locked' | 'kicked'; message: string };

/**
 * Enforces `roomLocked` and `kickedActors` while allowing already-admitted
 * participants to refresh their browser safely when the room is locked.
 */
export async function canEnterLockedClassroom(
	db: D1Database,
	classroom: ClassroomRow,
	actor: RoomActor,
	doNamespace?: DurableObjectNamespace
): Promise<LockCheckResult> {
	if (actor.kind === 'user' && (classroom.coach_id === actor.id || actor.isAdmin)) {
		return { allowed: true };
	}

	let locked =
		classroom.status === 'live' && parseClassroomSettings(classroom.settings_json).roomLocked;
	let admittedInDo = false;

	if (doNamespace) {
		try {
			const stub = doNamespace.get(doNamespace.idFromName(classroom.id));
			const res = await stub.fetch(
				`https://classroom-do/admission?classroomId=${encodeURIComponent(classroom.id)}&actorId=${encodeURIComponent(actor.id)}`
			);
			if (res.ok) {
				const data = (await res.json()) as {
					locked?: boolean;
					admitted?: boolean;
					kicked?: boolean;
				};
				if (data.kicked) {
					return {
						allowed: false,
						reason: 'kicked',
						message: 'You were removed from this classroom by the coach.'
					};
				}
				if (typeof data.locked === 'boolean') {
					locked = data.locked;
				}
				admittedInDo = Boolean(data.admitted);
			}
		} catch {
			// Fallback to D1 settings_json when DO is unavailable (e.g. vite dev)
		}
	}

	if (!locked) {
		return { allowed: true };
	}

	if (admittedInDo) {
		return { allowed: true };
	}

	if (actor.kind === 'user') {
		const invite = await queryFirst<{ classroom_id: string }>(
			db,
			`SELECT classroom_id FROM classroom_invites
			 WHERE classroom_id = ? AND student_id = ? AND status <> 'dismissed'`,
			[classroom.id, actor.id]
		);
		if (invite) {
			return { allowed: true };
		}

		const history = await queryFirst<{ classroom_id: string }>(
			db,
			`SELECT classroom_id FROM classroom_participants_history
			 WHERE classroom_id = ? AND user_id = ?`,
			[classroom.id, actor.id]
		);
		if (history) {
			return { allowed: true };
		}
	}

	return {
		allowed: false,
		reason: 'locked',
		message: 'This classroom is currently locked by the coach.'
	};
}
