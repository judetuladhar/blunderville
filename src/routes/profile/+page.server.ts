import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { getDb } from '$lib/server/db/client';
import {
	changeOwnPassword,
	loadOwnProfileData,
	ProfileServiceError,
	setCoachResetConsent,
	updateOwnProfile
} from '$lib/server/profile/service';

export const load: PageServerLoad = async ({ locals, platform }) => {
	if (!locals.user) {
		throw redirect(302, '/');
	}
	const db = getDb(platform);
	return loadOwnProfileData(db, locals.user);
};

export const actions: Actions = {
	updateProfile: async ({ locals, platform, request }) => {
		if (!locals.user) {
			throw redirect(302, '/');
		}
		const db = getDb(platform);
		const formData = await request.formData();

		try {
			await updateOwnProfile(db, locals.user, {
				displayName: String(formData.get('displayName') ?? ''),
				bio: String(formData.get('bio') ?? ''),
				chesscomUsername: String(formData.get('chesscomUsername') ?? ''),
				lichessUsername: String(formData.get('lichessUsername') ?? ''),
				selfReportedElo: String(formData.get('selfReportedElo') ?? '')
			});
			return { profileMessage: 'Profile updated.' };
		} catch (err) {
			if (err instanceof ProfileServiceError) {
				return fail(err.status, { profileError: err.message });
			}
			throw err;
		}
	},

	changePassword: async ({ locals, platform, request }) => {
		if (!locals.user) {
			throw redirect(302, '/');
		}
		const db = getDb(platform);
		const formData = await request.formData();

		const currentPassword = String(formData.get('currentPassword') ?? '');
		const newPassword = String(formData.get('newPassword') ?? '');
		const confirmPassword = String(formData.get('confirmPassword') ?? '');

		if (newPassword !== confirmPassword) {
			return fail(400, { passwordError: 'New passwords do not match.' });
		}

		try {
			await changeOwnPassword(
				db,
				locals.user.id,
				locals.sessionId,
				currentPassword,
				newPassword
			);
			return { passwordMessage: 'Password updated. Other sessions were signed out.' };
		} catch (err) {
			if (err instanceof ProfileServiceError) {
				return fail(err.status, { passwordError: err.message });
			}
			throw err;
		}
	},

	toggleResetConsent: async ({ locals, platform, request }) => {
		if (!locals.user) {
			throw redirect(302, '/');
		}
		const db = getDb(platform);
		const formData = await request.formData();

		const coachId = String(formData.get('coachId') ?? '').trim();
		const allow = String(formData.get('allow') ?? '0') === '1';

		try {
			await setCoachResetConsent(db, locals.user.id, coachId, allow);
			return {
				consentMessage: allow
					? 'Coach password-reset permission enabled.'
					: 'Coach password-reset permission revoked.'
			};
		} catch (err) {
			if (err instanceof ProfileServiceError) {
				return fail(err.status, { consentMessage: err.message });
			}
			throw err;
		}
	}
};
