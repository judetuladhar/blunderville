import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { requireAdmin } from '$lib/server/auth/guards';
import {
	adminLinkCoachStudent,
	createCoachAccount,
	setUserCoachRole
} from '$lib/server/auth/provisioning';
import { getAllUsersForAdmin } from '$lib/server/dashboard/queries';
import { getDb } from '$lib/server/db/client';
import { AuthServiceError } from '$lib/types/auth';

export const load: PageServerLoad = async ({ locals, platform }) => {
	if (!locals.user) {
		throw redirect(302, '/');
	}
	const admin = requireAdmin(locals);
	const db = getDb(platform);
	const allUsers = await getAllUsersForAdmin(db);

	return {
		user: admin,
		allUsers
	};
};

export const actions: Actions = {
	createCoach: async ({ request, locals, platform }) => {
		if (!locals.user) throw redirect(302, '/');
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
			return { section: 'coach' as const, success: `Created coach @${created.username}.` };
		} catch (err) {
			if (err instanceof AuthServiceError) {
				return fail(err.status, { section: 'coach' as const, error: err.message });
			}
			throw err;
		}
	},

	setCoachRole: async ({ request, locals, platform }) => {
		if (!locals.user) throw redirect(302, '/');
		const admin = requireAdmin(locals);
		const db = getDb(platform);
		const formData = await request.formData();
		const targetUserId = String(formData.get('targetUserId') ?? '').trim();
		const makeCoach = formData.get('makeCoach') === 'true';

		try {
			const updated = await setUserCoachRole(db, admin, targetUserId, makeCoach);
			return {
				section: 'admin' as const,
				success: `${updated.displayName} coach role ${makeCoach ? 'enabled' : 'removed'}.`
			};
		} catch (err) {
			if (err instanceof AuthServiceError) {
				return fail(err.status, { section: 'admin' as const, error: err.message });
			}
			throw err;
		}
	},

	adminLinkStudent: async ({ request, locals, platform }) => {
		if (!locals.user) throw redirect(302, '/');
		const admin = requireAdmin(locals);
		const db = getDb(platform);
		const formData = await request.formData();
		const coachId = String(formData.get('coachId') ?? '').trim();
		const studentId = String(formData.get('studentId') ?? '').trim();

		try {
			await adminLinkCoachStudent(db, admin, coachId, studentId);
			return { section: 'admin' as const, success: 'Coach-student link assigned.' };
		} catch (err) {
			if (err instanceof AuthServiceError) {
				return fail(err.status, { section: 'admin' as const, error: err.message });
			}
			throw err;
		}
	}
};
