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

const NO_STORE_PREFIXES = [
	'/dashboard',
	'/roster',
	'/profile',
	'/friends',
	'/analysis',
	'/collections',
	'/admin',
	'/prep',
	'/host',
	'/homework',
	'/rooms',
	'/logout'
] as const;

export function shouldPreventCaching(pathname: string, hasAuthOrGuestCookie: boolean): boolean {
	if (hasAuthOrGuestCookie) {
		return true;
	}
	return NO_STORE_PREFIXES.some(
		(prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
	);
}

export function applySecurityHeaders(response: Response, preventCaching: boolean): Response {
	if (response.status === 101) {
		return response;
	}

	const headers = new Headers(response.headers);
	headers.set('X-Content-Type-Options', 'nosniff');
	headers.set('X-Frame-Options', 'DENY');
	headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
	headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
	headers.set('Cross-Origin-Opener-Policy', 'same-origin');

	if (preventCaching) {
		headers.set('Cache-Control', 'private, no-store, must-revalidate');
		const existingVary = headers.get('Vary');
		if (!existingVary) {
			headers.set('Vary', 'Cookie');
		} else if (!existingVary.toLowerCase().includes('cookie')) {
			headers.set('Vary', `${existingVary}, Cookie`);
		}
	}

	return new Response(response.body, {
		status: response.status,
		statusText: response.statusText,
		headers
	});
}

export const handle: Handle = async ({ event, resolve }) => {
	event.locals = {
		user: null,
		sessionId: null,
		guest: null
	};

	const isSecure = !dev && event.url.protocol === 'https:';
	const rawSessionToken = event.cookies.get(SESSION_COOKIE_NAME);
	const rawGuestCookie = event.cookies.get(GUEST_COOKIE_NAME);
	const hasAnyCookie = Boolean(rawSessionToken || rawGuestCookie);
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

	if (rawGuestCookie) {
		const secret = resolveAuthSecret(event.platform, dev);
		const guest = await verifyGuestCookie(rawGuestCookie, secret);
		if (guest) {
			event.locals.guest = guest;
		} else {
			clearGuestCookie(event.cookies, isSecure);
		}
	}

	const response = await resolve(event);

	if (
		response.status === 101 ||
		event.request.headers.get('Upgrade')?.toLowerCase() === 'websocket'
	) {
		return response;
	}

	return applySecurityHeaders(response, shouldPreventCaching(event.url.pathname, hasAnyCookie));
};
