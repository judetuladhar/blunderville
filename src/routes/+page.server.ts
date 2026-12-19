import { dev } from '$app/environment';
import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { resolveRoomActor } from '$lib/server/auth/guards';
import {
	createGuestIdentity,
	resolveAuthSecret,
	sanitizeGuestDisplayName,
	setGuestCookie,
	signGuestCookie
} from '$lib/server/auth/guest';
import { authenticateUser } from '$lib/server/auth/provisioning';
import { recoverPasswordWithKey } from '$lib/server/auth/recovery';
import { createSession, setSessionCookie } from '$lib/server/auth/sessions';
import { getDb } from '$lib/server/db/client';
import { canEnterLockedClassroom } from '$lib/server/rooms/access';
import {
	isValidJoinCode,
	normalizeJoinCode,
	resolveClassroomByJoinCode
} from '$lib/server/rooms/joinCode';
import { AuthServiceError, type GuestIdentity } from '$lib/types/auth';
import { parseClassroomSettings } from '$lib/types/db';

export const load: PageServerLoad = async ({ locals }) => {
	if (locals.user) {
		throw redirect(302, '/dashboard');
	}
	return {};
};

export const actions: Actions = {
	login: async ({ request, platform, cookies, url }) => {
		const formData = await request.formData();
		const username = String(formData.get('username') ?? '').trim();
		const password = String(formData.get('password') ?? '');

		if (!username || !password) {
			return fail(400, {
				mode: 'login' as const,
				error: 'Enter both your username and password.',
				username
			});
		}

		const db = getDb(platform);
		const user = await authenticateUser(db, username, password);
		if (!user) {
			return fail(400, {
				mode: 'login' as const,
				error: 'Invalid username or password.',
				username
			});
		}

		const session = await createSession(db, user.id);
		const isSecure = !dev && url.protocol === 'https:';
		setSessionCookie(cookies, session.rawToken, session.expiresAt, isSecure);

		throw redirect(303, '/dashboard');
	},

	joinCode: async ({ request, platform, locals, cookies, url }) => {
		const formData = await request.formData();
		const rawCode = String(formData.get('code') ?? '');
		const rawDisplayName = String(formData.get('displayName') ?? '');
		const normalized = normalizeJoinCode(rawCode);

		if (!isValidJoinCode(normalized)) {
			return fail(400, {
				mode: 'join' as const,
				error: 'Enter a valid 6-character room code.',
				code: normalized,
				displayName: rawDisplayName
			});
		}

		const db = getDb(platform);
		const classroom = await resolveClassroomByJoinCode(db, normalized);
		if (!classroom) {
			return fail(404, {
				mode: 'join' as const,
				error: 'No classroom found for that code.',
				code: normalized,
				displayName: rawDisplayName
			});
		}

		const existingActor = resolveRoomActor(locals);
		if (existingActor) {
			const lockCheck = await canEnterLockedClassroom(
				db,
				classroom,
				existingActor,
				platform?.env?.CLASSROOM_DO
			);
			if (!lockCheck.allowed) {
				return fail(403, {
					mode: 'join' as const,
					error: lockCheck.message,
					code: normalized,
					displayName: rawDisplayName
				});
			}
		} else if (
			classroom.status === 'live' &&
			parseClassroomSettings(classroom.settings_json).roomLocked
		) {
			return fail(403, {
				mode: 'join' as const,
				error: 'This classroom is currently locked by the coach.',
				code: normalized,
				displayName: rawDisplayName
			});
		}

		if (!locals.user) {
			const trimmedName = rawDisplayName.trim();
			const guest: GuestIdentity = locals.guest
				? {
						guestId: locals.guest.guestId,
						displayName:
							trimmedName.length > 0
								? sanitizeGuestDisplayName(trimmedName)
								: locals.guest.displayName,
						createdAt: locals.guest.createdAt
					}
				: createGuestIdentity(trimmedName);

			const secret = resolveAuthSecret(platform, dev);
			const signed = await signGuestCookie(guest, secret);
			const isSecure = !dev && url.protocol === 'https:';
			setGuestCookie(cookies, signed, isSecure);
		}

		const targetCode = classroom.join_code ?? normalized;
		throw redirect(303, `/rooms/${targetCode}`);
	},

	recoverPassword: async ({ request, platform }) => {
		const formData = await request.formData();
		const username = String(formData.get('username') ?? '').trim();
		const recoveryKey = String(formData.get('recoveryKey') ?? '');
		const newPassword = String(formData.get('newPassword') ?? '');
		const confirmPassword = String(formData.get('confirmPassword') ?? '');

		if (newPassword !== confirmPassword) {
			return fail(400, {
				mode: 'recover' as const,
				error: 'New passwords do not match.',
				username
			});
		}

		const db = getDb(platform);
		try {
			await recoverPasswordWithKey(db, username, recoveryKey, newPassword);
			return {
				mode: 'login' as const,
				success: 'Password updated. You can now log in with your new password.',
				username
			};
		} catch (err) {
			if (err instanceof AuthServiceError) {
				return fail(err.status, {
					mode: 'recover' as const,
					error: err.message,
					username
				});
			}
			throw err;
		}
	}
};
