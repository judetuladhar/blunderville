import { queryFirst } from '$lib/server/db/client';
import type { RoomActor } from '$lib/types/auth';
import type { ClassroomRow } from '$lib/types/db';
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
