import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import {
	getCoachClassrooms,
	getCoachHomeworkSummary,
	getFriendsSummary,
	getPendingInvites,
	getStudentClassroomHistory,
	getStudentHomework,
	recordParticipantHistory
} from '$lib/server/dashboard/queries';
import { execute, getDb, queryFirst } from '$lib/server/db/client';
import {
	isValidJoinCode,
	normalizeJoinCode,
	resolveClassroomByJoinCode
} from '$lib/server/rooms/joinCode';

export const load: PageServerLoad = async ({ locals, platform }) => {
	if (!locals.user) {
		throw redirect(302, '/');
	}

	const db = getDb(platform);
	const user = locals.user;

	const [
		invites,
		friends,
		studentHistory,
		coachClassrooms,
		studentHomework,
		coachHomeworkSummary
	] = await Promise.all([
		getPendingInvites(db, user.id),
		getFriendsSummary(db, user.id),
		getStudentClassroomHistory(db, user.id),
		user.roles.isCoach ? getCoachClassrooms(db, user.id) : Promise.resolve([]),
		getStudentHomework(db, user.id),
		user.roles.isCoach
			? getCoachHomeworkSummary(db, user.id)
			: Promise.resolve({ managedStudentCount: 0, assignedCount: 0 })
	]);

	return {
		user,
		invites,
		friends,
		studentHistory,
		coachClassrooms,
		studentHomework,
		coachHomeworkSummary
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
	}
};
