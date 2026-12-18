import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { requireAdmin, requireCoach } from '$lib/server/auth/guards';
import {
	createCoachAccount,
	createStudentAccount,
	resetStudentPassword
} from '$lib/server/auth/provisioning';
import { getAllCoaches, getManagedStudents } from '$lib/server/dashboard/queries';
import { getDb } from '$lib/server/db/client';
import { AuthServiceError } from '$lib/types/auth';

export const load: PageServerLoad = async ({ locals, platform }) => {
	if (!locals.user) {
		throw redirect(302, '/');
	}
	const actor = requireCoach(locals);
	const db = getDb(platform);

	const [students, coaches] = await Promise.all([
		getManagedStudents(db, actor),
		actor.roles.isAdmin ? getAllCoaches(db) : Promise.resolve([])
	]);

	return {
		user: actor,
		students,
		coaches
	};
};

export const actions: Actions = {
	createStudent: async ({ request, locals, platform }) => {
		if (!locals.user) {
			throw redirect(302, '/');
		}
		const actor = requireCoach(locals);
		const db = getDb(platform);
		const formData = await request.formData();

		try {
			const created = await createStudentAccount(db, actor, {
				username: String(formData.get('username') ?? ''),
				displayName: String(formData.get('displayName') ?? ''),
				password: String(formData.get('password') ?? ''),
				parentEmail: String(formData.get('parentEmail') ?? ''),
				chesscomUsername: String(formData.get('chesscomUsername') ?? ''),
				lichessUsername: String(formData.get('lichessUsername') ?? '')
			});
			return {
				section: 'student' as const,
				success: `Created student @${created.username}.`
			};
		} catch (err) {
			if (err instanceof AuthServiceError) {
				return fail(err.status, {
					section: 'student' as const,
					error: err.message
				});
			}
			throw err;
		}
	},

	resetPassword: async ({ request, locals, platform }) => {
		if (!locals.user) {
			throw redirect(302, '/');
		}
		const actor = requireCoach(locals);
		const db = getDb(platform);
		const formData = await request.formData();

		const studentId = String(formData.get('studentId') ?? '').trim();
		const newPassword = String(formData.get('newPassword') ?? '');

		try {
			await resetStudentPassword(db, actor, studentId, newPassword);
			return {
				section: 'reset' as const,
				resetStudentId: studentId,
				success: 'Password updated and active sessions cleared.'
			};
		} catch (err) {
			if (err instanceof AuthServiceError) {
				return fail(err.status, {
					section: 'reset' as const,
					resetStudentId: studentId,
					error: err.message
				});
			}
			throw err;
		}
	},

	createCoach: async ({ request, locals, platform }) => {
		if (!locals.user) {
			throw redirect(302, '/');
		}
		const admin = requireAdmin(locals);
		const db = getDb(platform);
		const formData = await request.formData();

		try {
			const created = await createCoachAccount(db, admin, {
				username: String(formData.get('username') ?? ''),
				displayName: String(formData.get('displayName') ?? ''),
				password: String(formData.get('password') ?? ''),
				alsoStudent: formData.get('alsoStudent') === 'on'
			});
			return {
				section: 'coach' as const,
				success: `Created coach @${created.username}.`
			};
		} catch (err) {
			if (err instanceof AuthServiceError) {
				return fail(err.status, {
					section: 'coach' as const,
					error: err.message
				});
			}
			throw err;
		}
	}
};
