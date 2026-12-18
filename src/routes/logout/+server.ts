import { dev } from '$app/environment';
import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { clearSessionCookie, invalidateSession } from '$lib/server/auth/sessions';

export const POST: RequestHandler = async ({ locals, platform, cookies, url }) => {
	const db = platform?.env?.DB;
	if (locals.sessionId && db) {
		await invalidateSession(db, locals.sessionId);
	}

	const isSecure = !dev && url.protocol === 'https:';
	clearSessionCookie(cookies, isSecure);

	throw redirect(303, '/');
};
