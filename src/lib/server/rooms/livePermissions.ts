import { resolveRoomActor } from '$lib/server/auth/guards';
import { getDb } from '$lib/server/db/client';
import { canAccessClassroom, resolveRoleInRoom } from '$lib/server/rooms/access';
import { resolveClassroomByJoinCode } from '$lib/server/rooms/joinCode';
import { parseClassroomSettings } from '$lib/types/db';
import type { EffectiveParticipantPermissions } from '$lib/types/live';

export type LiveRoomTool = 'engine' | 'openings';

export interface ToolAccessResult {
	allowed: boolean;
	status?: number;
	message?: string;
}

export async function checkLiveRoomToolAccess(
	platform: App.Platform | undefined,
	locals: App.Locals,
	classroomCode: string | null | undefined,
	tool: LiveRoomTool
): Promise<ToolAccessResult> {
	const code = classroomCode?.trim();
	if (!code) {
		return { allowed: true };
	}

	const db = getDb(platform);
	const classroom = await resolveClassroomByJoinCode(db, code);
	if (!classroom) {
		return { allowed: false, status: 404, message: 'Classroom not found.' };
	}

	const actor = resolveRoomActor(locals);
	if (!actor) {
		return { allowed: false, status: 401, message: 'Authentication or guest session required.' };
	}

	const canAccess = await canAccessClassroom(db, classroom, actor);
	if (!canAccess) {
		return { allowed: false, status: 403, message: 'Classroom access denied.' };
	}

	const role = resolveRoleInRoom(classroom, actor);
	if (role === 'coach') {
		return { allowed: true };
	}

	const doNamespace = platform?.env?.CLASSROOM_DO;
	if (doNamespace) {
		try {
			const stub = doNamespace.get(doNamespace.idFromName(classroom.id));
			const permsUrl = new URL('https://classroom-do/permissions');
			permsUrl.searchParams.set('classroomId', classroom.id);
			permsUrl.searchParams.set('actorId', actor.id);
			permsUrl.searchParams.set('role', role);
			const res = await stub.fetch(permsUrl.toString());
			if (res.ok) {
				const perms = (await res.json()) as EffectiveParticipantPermissions;
				const permitted = tool === 'engine' ? perms.canUseEngine : perms.canUseOpeningsDb;
				if (!permitted) {
					return {
						allowed: false,
						status: 403,
						message:
							tool === 'engine'
								? 'Engine evaluation is locked by the coach.'
								: 'Openings database is locked by the coach.'
					};
				}
				return { allowed: true };
			}
		} catch {
			// Fall back to D1 settings in vite dev without DO runtime
		}
	}

	const settings = parseClassroomSettings(classroom.settings_json);
	const permitted = tool === 'engine' ? settings.allowEngineEval : settings.allowOpeningsDb;
	if (!permitted) {
		return {
			allowed: false,
			status: 403,
			message:
				tool === 'engine'
					? 'Engine evaluation is locked by the coach.'
					: 'Openings database is locked by the coach.'
		};
	}

	return { allowed: true };
}
