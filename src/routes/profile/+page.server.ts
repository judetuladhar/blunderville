import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { getDb } from '$lib/server/db/client';
import {
	changeOwnPassword,
	disableKidMode,
	enableKidMode,
	loadOwnProfileData,
	ProfileServiceError,
	regenerateOwnRecoveryKey,
	setCoachResetConsent,
	updateOwnProfile,
	verifyGuardianIfKidMode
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
				chesstempoUsername: String(formData.get('chesstempoUsername') ?? ''),
				chesstempoRapid: String(formData.get('chesstempoRapid') ?? ''),
				chesstempoBlitz: String(formData.get('chesstempoBlitz') ?? ''),
				chesstempoBullet: String(formData.get('chesstempoBullet') ?? ''),
				chesstempoPuzzle: String(formData.get('chesstempoPuzzle') ?? ''),
				selfReportedElo: String(formData.get('selfReportedElo') ?? ''),
				guardianPassword: String(formData.get('guardianPassword') ?? '')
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
		const guardianPassword = String(formData.get('guardianPassword') ?? '');

		if (newPassword !== confirmPassword) {
			return fail(400, { passwordError: 'New passwords do not match.' });
		}

		try {
			await changeOwnPassword(
				db,
				locals.user.id,
				locals.sessionId,
				currentPassword,
				newPassword,
				guardianPassword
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
		const guardianPassword = String(formData.get('guardianPassword') ?? '');

		try {
			await setCoachResetConsent(db, locals.user.id, coachId, allow, guardianPassword);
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
	},

	verifyGuardian: async ({ locals, platform, request }) => {
		if (!locals.user) {
			throw redirect(302, '/');
		}
		const db = getDb(platform);
		const formData = await request.formData();
		const guardianPassword = String(formData.get('guardianPassword') ?? '');
		try {
			await verifyGuardianIfKidMode(db, locals.user.id, guardianPassword);
			return { guardianUnlocked: true };
		} catch (err) {
			if (err instanceof ProfileServiceError) {
				return fail(err.status, { guardianError: err.message });
			}
			throw err;
		}
	},

	regenerateRecoveryKey: async ({ locals, platform, request }) => {
		if (!locals.user) {
			throw redirect(302, '/');
		}
		const db = getDb(platform);
		const formData = await request.formData();
		const guardianPassword = String(formData.get('guardianPassword') ?? '');
		try {
			const issuedRecoveryKey = await regenerateOwnRecoveryKey(
				db,
				locals.user.id,
				guardianPassword
			);
			return {
				issuedRecoveryKey,
				safetyMessage: 'New recovery key generated. Save it in a safe place.'
			};
		} catch (err) {
			if (err instanceof ProfileServiceError) {
				return fail(err.status, { safetyError: err.message });
			}
			throw err;
		}
	},

	enableKidMode: async ({ locals, platform, request }) => {
		if (!locals.user) {
			throw redirect(302, '/');
		}
		const db = getDb(platform);
		const formData = await request.formData();
		const guardianPassword = String(formData.get('guardianPassword') ?? '');
		const confirm = String(formData.get('confirmGuardianPassword') ?? '');
		if (guardianPassword !== confirm) {
			return fail(400, { safetyError: 'Adult/Guardian passwords do not match.' });
		}
		try {
			await enableKidMode(db, locals.user.id, guardianPassword);
			return { safetyMessage: 'Kid Mode enabled. Profile edits now require the Adult/Guardian password.' };
		} catch (err) {
			if (err instanceof ProfileServiceError) {
				return fail(err.status, { safetyError: err.message });
			}
			throw err;
		}
	},

	disableKidMode: async ({ locals, platform, request }) => {
		if (!locals.user) {
			throw redirect(302, '/');
		}
		const db = getDb(platform);
		const formData = await request.formData();
		const guardianPassword = String(formData.get('guardianPassword') ?? '');
		try {
			await disableKidMode(db, locals.user.id, guardianPassword);
			return { safetyMessage: 'Kid Mode disabled.' };
		} catch (err) {
			if (err instanceof ProfileServiceError) {
				return fail(err.status, { safetyError: err.message });
			}
			throw err;
		}
	}
};
