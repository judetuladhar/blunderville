import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { resolveRoomActor } from '$lib/server/auth/guards';
import { ensureUserConnectCode } from '$lib/server/auth/connectCode';
import { respondToConnectionRequest } from '$lib/server/auth/provisioning';
import {
	getCoachClassrooms,
	getCoachHomeworkSummary,
	getDashboardWorkspaceSnapshot,
	getFriendsSummary,
	getPendingConnectionRequests,
	getPendingInvites,
	getStudentClassroomHistory,
	getStudentHomework,
	recordParticipantHistory
} from '$lib/server/dashboard/queries';
import { execute, getDb, queryFirst } from '$lib/server/db/client';
import { canEnterLockedClassroom } from '$lib/server/rooms/access';
import {
	isValidJoinCode,
	normalizeJoinCode,
	resolveClassroomByJoinCode
} from '$lib/server/rooms/joinCode';
import { recordDailyActivity } from '$lib/server/streaks/service';
import { AuthServiceError } from '$lib/types/auth';

export const load: PageServerLoad = async ({ locals, platform }) => {
	if (!locals.user) {
		throw redirect(302, '/');
	}

	const cf = (platform as { cf?: { timezone?: string } } | undefined)?.cf;
	const timeZone = typeof cf?.timezone === 'string' && cf.timezone ? cf.timezone : null;

	const db = getDb(platform);
	const user = { ...locals.user };
	if (!user.connectCode) {
		user.connectCode = await ensureUserConnectCode(db, user.id);
	}

	const [
		invites,
		connectionRequests,
		friends,
		studentHistory,
		coachClassrooms,
		studentHomework,
		coachHomeworkSummary,
		streak,
		workspaceSnapshot
	] = await Promise.all([
		getPendingInvites(db, user.id),
		getPendingConnectionRequests(db, user.id),
		getFriendsSummary(db, user.id),
		getStudentClassroomHistory(db, user.id),
		user.roles.isCoach ? getCoachClassrooms(db, user.id) : Promise.resolve([]),
		getStudentHomework(db, user.id),
		user.roles.isCoach
			? getCoachHomeworkSummary(db, user.id)
			: Promise.resolve({ managedStudentCount: 0, assignedCount: 0 }),
		recordDailyActivity(db, user.id),
		getDashboardWorkspaceSnapshot(db, user)
	]);

	return {
		user,
		invites,
		connectionRequests,
		friends,
		studentHistory,
		coachClassrooms,
		studentHomework,
		coachHomeworkSummary,
		streak,
		workspaceSnapshot,
		timeZone
	};
};

export const actions: Actions = {
	joinCode: async ({ request, locals, platform }) => {
		if (!locals.user) {
			throw redirect(302, '/');
		}

		const formData = await request.formData();
		const normalized = normalizeJoinCode(String(formData.get('code') ?? ''));

		if (!isValidJoinCode(normalized)) {
			return fail(400, {
				joinError: 'Enter a valid 6-character room code.',
				code: normalized
			});
		}

		const db = getDb(platform);
		const classroom = await resolveClassroomByJoinCode(db, normalized);
		if (!classroom) {
			return fail(404, {
				joinError: 'No classroom found for that code.',
				code: normalized
			});
		}

		const actor = resolveRoomActor(locals);
		if (actor) {
			const lockCheck = await canEnterLockedClassroom(
				db,
				classroom,
				actor,
				platform?.env?.CLASSROOM_DO
			);
			if (!lockCheck.allowed) {
				return fail(403, {
					joinError: lockCheck.message,
					code: normalized
				});
			}
		}

		const roleInRoom = classroom.coach_id === locals.user.id ? 'coach' : 'student';
		await recordParticipantHistory(db, classroom.id, locals.user.id, roleInRoom);

		throw redirect(303, `/rooms/${classroom.join_code ?? normalized}`);
	},

	acceptInvite: async ({ request, locals, platform }) => {
		if (!locals.user) {
			throw redirect(302, '/');
		}

		const formData = await request.formData();
		const classroomId = String(formData.get('classroomId') ?? '').trim();
		if (!classroomId) {
			return fail(400, { inviteError: 'Missing classroom ID.' });
		}

		const db = getDb(platform);
		const invite = await queryFirst<{ join_code: string | null }>(
			db,
			`SELECT c.join_code
			 FROM classroom_invites ci
			 JOIN classrooms c ON c.id = ci.classroom_id
			 WHERE ci.classroom_id = ? AND ci.student_id = ? AND ci.status = 'pending'`,
			[classroomId, locals.user.id]
		);

		if (!invite || !invite.join_code) {
			return fail(404, { inviteError: 'Invite is no longer active.' });
		}

		await execute(
			db,
			`UPDATE classroom_invites SET status = 'accepted'
			 WHERE classroom_id = ? AND student_id = ?`,
			[classroomId, locals.user.id]
		);
		await recordParticipantHistory(db, classroomId, locals.user.id, 'student');

		throw redirect(303, `/rooms/${invite.join_code}`);
	},

	dismissInvite: async ({ request, locals, platform }) => {
		if (!locals.user) {
			throw redirect(302, '/');
		}

		const formData = await request.formData();
		const classroomId = String(formData.get('classroomId') ?? '').trim();
		if (!classroomId) {
			return fail(400, { inviteError: 'Missing classroom ID.' });
		}

		const db = getDb(platform);
		await execute(
			db,
			`UPDATE classroom_invites SET status = 'dismissed'
			 WHERE classroom_id = ? AND student_id = ?`,
			[classroomId, locals.user.id]
		);

		return { dismissed: classroomId };
	},

	acceptConnection: async ({ request, locals, platform }) => {
		if (!locals.user) {
			throw redirect(302, '/');
		}
		const formData = await request.formData();
		const requestId = String(formData.get('requestId') ?? '').trim();
		const db = getDb(platform);
		try {
			await respondToConnectionRequest(db, locals.user, requestId, true);
			return { connectionHandled: requestId };
		} catch (err) {
			if (err instanceof AuthServiceError) {
				return fail(err.status, { inviteError: err.message });
			}
			throw err;
		}
	},

	declineConnection: async ({ request, locals, platform }) => {
		if (!locals.user) {
			throw redirect(302, '/');
		}
		const formData = await request.formData();
		const requestId = String(formData.get('requestId') ?? '').trim();
		const db = getDb(platform);
		try {
			await respondToConnectionRequest(db, locals.user, requestId, false);
			return { connectionHandled: requestId };
		} catch (err) {
			if (err instanceof AuthServiceError) {
				return fail(err.status, { inviteError: err.message });
			}
			throw err;
		}
	},

	deleteClassroom: async ({ request, locals, platform }) => {
		if (!locals.user) {
			throw redirect(302, '/');
		}
		const formData = await request.formData();
		const classroomId = String(formData.get('classroomId') ?? '').trim();
		if (!classroomId) {
			return fail(400, { classroomActionError: 'Missing classroom ID.' });
		}

		const db = getDb(platform);
		const room = await queryFirst<{ id: string; coach_id: string; status: string }>(
			db,
			`SELECT id, coach_id, status FROM classrooms WHERE id = ?`,
			[classroomId]
		);
		if (!room) {
			return fail(404, { classroomActionError: 'Classroom not found.' });
		}
		if (room.coach_id !== locals.user.id && !locals.user.roles.isAdmin) {
			return fail(403, { classroomActionError: 'Only the classroom coach can delete it.' });
		}
		if (room.status === 'live') {
			return fail(409, {
				classroomActionError: 'End the live session before deleting this classroom.'
			});
		}

		await execute(db, `DELETE FROM classrooms WHERE id = ?`, [classroomId]);
		return { deletedClassroomId: classroomId };
	},

	removeHistory: async ({ request, locals, platform }) => {
		if (!locals.user) {
			throw redirect(302, '/');
		}
		const formData = await request.formData();
		const classroomId = String(formData.get('classroomId') ?? '').trim();
		if (!classroomId) {
			return fail(400, { classroomActionError: 'Missing classroom ID.' });
		}

		const db = getDb(platform);
		const room = await queryFirst<{ status: string }>(
			db,
			`SELECT status FROM classrooms WHERE id = ?`,
			[classroomId]
		);
		if (room && room.status === 'live') {
			return fail(409, {
				classroomActionError: 'Cannot remove an active live classroom from recent history.'
			});
		}

		await execute(
			db,
			`DELETE FROM classroom_participants_history WHERE classroom_id = ? AND user_id = ?`,
			[classroomId, locals.user.id]
		);
		return { removedHistoryId: classroomId };
	}
};
