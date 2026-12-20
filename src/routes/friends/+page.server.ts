import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { ensureUserConnectCode } from '$lib/server/auth/connectCode';
import { getDb } from '$lib/server/db/client';
import {
	cancelOutgoingRequest,
	FriendsServiceError,
	inviteUserToLiveRoom,
	loadFriendsDirectory,
	removeFriendConnection,
	respondToIncomingRequest,
	sendConnectionRequest,
	unlinkCoachOrStudent
} from '$lib/server/friends/service';
import type { ConnectionRequestKind } from '$lib/types/db';

export const load: PageServerLoad = async ({ locals, platform, url }) => {
	if (!locals.user) {
		throw redirect(302, '/');
	}
	const db = getDb(platform);
	const user = { ...locals.user };
	if (!user.connectCode) {
		user.connectCode = await ensureUserConnectCode(db, user.id);
	}

	const directory = await loadFriendsDirectory(db, user);
	return {
		user,
		directory,
		prefillConnectCode: url.searchParams.get('connect') ?? '',
		origin: url.origin
	};
};

export const actions: Actions = {
	sendRequest: async ({ request, locals, platform }) => {
		if (!locals.user) throw redirect(302, '/');
		const db = getDb(platform);
		const fd = await request.formData();
		const identifier = String(fd.get('identifier') ?? '');
		const kind = (String(fd.get('kind') ?? 'friend') === 'coach_student'
			? 'coach_student'
			: 'friend') as ConnectionRequestKind;
		const guardianPassword = String(fd.get('guardianPassword') ?? '');

		try {
			await sendConnectionRequest(db, locals.user, identifier, kind, guardianPassword);
			return { requestMessage: 'Connection request sent.' };
		} catch (err) {
			if (err instanceof FriendsServiceError) {
				return fail(err.status, { requestError: err.message });
			}
			throw err;
		}
	},

	acceptRequest: async ({ request, locals, platform }) => {
		if (!locals.user) throw redirect(302, '/');
		const db = getDb(platform);
		const fd = await request.formData();
		const requestId = String(fd.get('requestId') ?? '').trim();
		const guardianPassword = String(fd.get('guardianPassword') ?? '');

		try {
			await respondToIncomingRequest(db, locals.user, requestId, true, guardianPassword);
			return { requestMessage: 'Connection accepted.' };
		} catch (err) {
			if (err instanceof FriendsServiceError) {
				return fail(err.status, { requestError: err.message });
			}
			throw err;
		}
	},

	declineRequest: async ({ request, locals, platform }) => {
		if (!locals.user) throw redirect(302, '/');
		const db = getDb(platform);
		const fd = await request.formData();
		const requestId = String(fd.get('requestId') ?? '').trim();

		try {
			await respondToIncomingRequest(db, locals.user, requestId, false);
			return { requestMessage: 'Request declined.' };
		} catch (err) {
			if (err instanceof FriendsServiceError) {
				return fail(err.status, { requestError: err.message });
			}
			throw err;
		}
	},

	cancelRequest: async ({ request, locals, platform }) => {
		if (!locals.user) throw redirect(302, '/');
		const db = getDb(platform);
		const fd = await request.formData();
		const requestId = String(fd.get('requestId') ?? '').trim();

		try {
			await cancelOutgoingRequest(db, locals.user, requestId);
			return { requestMessage: 'Request cancelled.' };
		} catch (err) {
			if (err instanceof FriendsServiceError) {
				return fail(err.status, { requestError: err.message });
			}
			throw err;
		}
	},

	removeFriend: async ({ request, locals, platform }) => {
		if (!locals.user) throw redirect(302, '/');
		const db = getDb(platform);
		const fd = await request.formData();
		const targetUserId = String(fd.get('targetUserId') ?? '').trim();
		const guardianPassword = String(fd.get('guardianPassword') ?? '');

		try {
			await removeFriendConnection(db, locals.user, targetUserId, guardianPassword);
			return { directoryMessage: 'Friend removed.' };
		} catch (err) {
			if (err instanceof FriendsServiceError) {
				return fail(err.status, { directoryError: err.message });
			}
			throw err;
		}
	},

	unlinkCoach: async ({ request, locals, platform }) => {
		if (!locals.user) throw redirect(302, '/');
		const db = getDb(platform);
		const fd = await request.formData();
		const targetUserId = String(fd.get('targetUserId') ?? '').trim();
		const guardianPassword = String(fd.get('guardianPassword') ?? '');

		try {
			await unlinkCoachOrStudent(db, locals.user, targetUserId, guardianPassword);
			return { directoryMessage: 'Coach-student link removed.' };
		} catch (err) {
			if (err instanceof FriendsServiceError) {
				return fail(err.status, { directoryError: err.message });
			}
			throw err;
		}
	},

	inviteToLiveRoom: async ({ request, locals, platform }) => {
		if (!locals.user) throw redirect(302, '/');
		const db = getDb(platform);
		const fd = await request.formData();
		const classroomId = String(fd.get('classroomId') ?? '').trim();
		const targetUserId = String(fd.get('targetUserId') ?? '').trim();

		try {
			const res = await inviteUserToLiveRoom(db, locals.user, classroomId, targetUserId);
			return { directoryMessage: `Invited to ${res.classroomTitle} (${res.joinCode}).` };
		} catch (err) {
			if (err instanceof FriendsServiceError) {
				return fail(err.status, { directoryError: err.message });
			}
			throw err;
		}
	}
};
