import { dev } from '$app/environment';
import type { Handle } from '@sveltejs/kit';
import {
	clearGuestCookie,
	GUEST_COOKIE_NAME,
	resolveAuthSecret,
	verifyGuestCookie
} from '$lib/server/auth/guest';
import {
	clearSessionCookie,
	SESSION_COOKIE_NAME,
	setSessionCookie,
	validateSession
} from '$lib/server/auth/sessions';

export const handle: Handle = async ({ event, resolve }) => {
	event.locals = {
		user: null,
		sessionId: null,
		guest: null
	};

	const isSecure = !dev && event.url.protocol === 'https:';
	const rawSessionToken = event.cookies.get(SESSION_COOKIE_NAME);
	const db = event.platform?.env?.DB;

	if (rawSessionToken && db) {
		const validated = await validateSession(db, rawSessionToken);
		if (validated) {
			event.locals.user = validated.user;
			event.locals.sessionId = validated.sessionId;
			if (validated.renewed) {
				setSessionCookie(event.cookies, rawSessionToken, validated.expiresAt, isSecure);
			}
		} else {
			clearSessionCookie(event.cookies, isSecure);
		}
	}

	const rawGuestCookie = event.cookies.get(GUEST_COOKIE_NAME);
	if (rawGuestCookie) {
		const secret = resolveAuthSecret(event.platform, dev);
		const guest = await verifyGuestCookie(rawGuestCookie, secret);
		if (guest) {
			event.locals.guest = guest;
		} else {
			clearGuestCookie(event.cookies, isSecure);
		}
	}

	return resolve(event);
};
