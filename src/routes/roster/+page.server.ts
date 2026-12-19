import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { ensureUserConnectCode } from '$lib/server/auth/connectCode';
import { requireAdmin, requireCoach } from '$lib/server/auth/guards';
import {
	adminLinkCoachStudent,
	createCoachAccount,
	createStudentAccount,
	issueRecoveryKeyForManagedStudent,
	requestConnectionByCode,
	resetStudentPassword,
	setUserCoachRole,
	unlinkStudentFromCoach
} from '$lib/server/auth/provisioning';
import { getAllUsersForAdmin, getManagedStudents } from '$lib/server/dashboard/queries';
import { getDb } from '$lib/server/db/client';
import { AuthServiceError } from '$lib/types/auth';

export const load: PageServerLoad = async ({ locals, platform }) => {
	if (!locals.user) {
		throw redirect(302, '/');
	}
	const actor = requireCoach(locals);
	const db = getDb(platform);
	const user = { ...actor };
	if (!user.connectCode) {
		user.connectCode = await ensureUserConnectCode(db, user.id);
	}

	const [students, allUsers] = await Promise.all([
		getManagedStudents(db, user),
		user.roles.isAdmin ? getAllUsersForAdmin(db) : Promise.resolve([])
	]);

	return {
		user,
		students,
		allUsers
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
				lichessUsername: String(formData.get('lichessUsername') ?? ''),
				kidModeEnabled: formData.get('kidModeEnabled') === 'on',
				guardianPassword: String(formData.get('guardianPassword') ?? '')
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

	issueStudentRecoveryKey: async ({ request, locals, platform }) => {
		if (!locals.user) {
			throw redirect(302, '/');
		}
		const actor = requireCoach(locals);
		const db = getDb(platform);
		const formData = await request.formData();
		const studentId = String(formData.get('studentId') ?? '').trim();

		try {
			const issuedKey = await issueRecoveryKeyForManagedStudent(db, actor, studentId);
			return {
				section: 'reset' as const,
				resetStudentId: studentId,
				issuedKey,
				success: `Recovery Key issued: ${issuedKey}`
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

	unlinkStudent: async ({ request, locals, platform }) => {
		if (!locals.user) {
			throw redirect(302, '/');
		}
		const actor = requireCoach(locals);
		const db = getDb(platform);
		const formData = await request.formData();
		const coachId = String(formData.get('coachId') ?? actor.id).trim();
		const studentId = String(formData.get('studentId') ?? '').trim();

		try {
			await unlinkStudentFromCoach(db, actor, coachId, studentId);
			return { section: 'link' as const, success: 'Student unlinked from roster.' };
		} catch (err) {
			if (err instanceof AuthServiceError) {
				return fail(err.status, { section: 'link' as const, error: err.message });
			}
			throw err;
		}
	},

	linkByCode: async ({ request, locals, platform }) => {
		if (!locals.user) {
			throw redirect(302, '/');
		}
		const actor = requireCoach(locals);
		const db = getDb(platform);
		const formData = await request.formData();
		const code = String(formData.get('connectCode') ?? '');

		try {
			await requestConnectionByCode(db, actor, code, 'coach_student');
			return { section: 'link' as const, success: 'Coach-student connection request sent.' };
		} catch (err) {
			if (err instanceof AuthServiceError) {
				return fail(err.status, { section: 'link' as const, error: err.message });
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
	},

	setCoachRole: async ({ request, locals, platform }) => {
		if (!locals.user) {
			throw redirect(302, '/');
		}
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
		if (!locals.user) {
			throw redirect(302, '/');
		}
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
