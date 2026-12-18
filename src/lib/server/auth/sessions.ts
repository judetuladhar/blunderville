import type { Cookies } from '@sveltejs/kit';
import { execute, mapUserRow, queryFirst } from '$lib/server/db/client';
import { bytesToBase64Url } from './password';
import type { User, UserRow } from '$lib/types/db';

export const SESSION_COOKIE_NAME = 'bv_session';
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const SESSION_RENEW_THRESHOLD_MS = 15 * 24 * 60 * 60 * 1000;
export const LAST_SEEN_THROTTLE_MS = 5 * 60 * 1000;

const textEncoder = new TextEncoder();

export interface CreatedSession {
	rawToken: string;
	sessionId: string;
	expiresAt: number;
}

export interface ValidatedSession {
	user: User;
	sessionId: string;
	expiresAt: number;
	renewed: boolean;
}

export function generateSessionToken(): string {
	return bytesToBase64Url(crypto.getRandomValues(new Uint8Array(32)));
}

export async function hashSessionToken(rawToken: string): Promise<string> {
	const digest = await crypto.subtle.digest('SHA-256', textEncoder.encode(rawToken));
	const bytes = new Uint8Array(digest);
	let hex = '';
	for (let i = 0; i < bytes.length; i += 1) {
		hex += bytes[i].toString(16).padStart(2, '0');
	}
	return hex;
}

export async function createSession(
	db: D1Database,
	userId: string,
	now = Date.now()
): Promise<CreatedSession> {
	const rawToken = generateSessionToken();
	const sessionId = await hashSessionToken(rawToken);
	const expiresAt = now + SESSION_TTL_MS;
	const createdAt = new Date(now).toISOString();

	await execute(
		db,
		`INSERT INTO sessions (id, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)`,
		[sessionId, userId, expiresAt, createdAt]
	);

	return { rawToken, sessionId, expiresAt };
}

interface SessionUserJoinRow extends UserRow {
	session_id: string;
	session_expires_at: number;
}

export async function validateSession(
	db: D1Database,
	rawToken: string,
	now = Date.now()
): Promise<ValidatedSession | null> {
	if (!rawToken || rawToken.length > 256) {
		return null;
	}

	const sessionId = await hashSessionToken(rawToken);
	const row = await queryFirst<SessionUserJoinRow>(
		db,
		`SELECT s.id AS session_id, s.expires_at AS session_expires_at, u.*
		 FROM sessions s
		 JOIN users u ON u.id = s.user_id
		 WHERE s.id = ?`,
		[sessionId]
	);

	if (!row) {
		return null;
	}

	if (row.session_expires_at <= now) {
		await execute(db, `DELETE FROM sessions WHERE id = ?`, [sessionId]);
		return null;
	}

	let expiresAt = row.session_expires_at;
	let renewed = false;

	if (expiresAt - now < SESSION_RENEW_THRESHOLD_MS) {
		expiresAt = now + SESSION_TTL_MS;
		renewed = true;
		await execute(db, `UPDATE sessions SET expires_at = ? WHERE id = ?`, [expiresAt, sessionId]);
	}

	const user = mapUserRow(row);
	const lastSeenMs = user.lastSeenAt ? Date.parse(user.lastSeenAt) : NaN;
	if (!Number.isFinite(lastSeenMs) || now - lastSeenMs >= LAST_SEEN_THROTTLE_MS) {
		const nowIso = new Date(now).toISOString();
		await execute(db, `UPDATE users SET last_seen_at = ? WHERE id = ?`, [nowIso, user.id]);
		user.lastSeenAt = nowIso;
	}

	return { user, sessionId, expiresAt, renewed };
}

export async function invalidateSession(db: D1Database, sessionId: string): Promise<void> {
	await execute(db, `DELETE FROM sessions WHERE id = ?`, [sessionId]);
}

export async function invalidateUserSessions(db: D1Database, userId: string): Promise<void> {
	await execute(db, `DELETE FROM sessions WHERE user_id = ?`, [userId]);
}

export async function purgeExpiredSessions(db: D1Database, now = Date.now()): Promise<void> {
	await execute(db, `DELETE FROM sessions WHERE expires_at <= ?`, [now]);
}

export function setSessionCookie(
	cookies: Cookies,
	rawToken: string,
	expiresAt: number,
	isSecure: boolean
): void {
	cookies.set(SESSION_COOKIE_NAME, rawToken, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: isSecure,
		expires: new Date(expiresAt)
	});
}

export function clearSessionCookie(cookies: Cookies, isSecure: boolean): void {
	cookies.delete(SESSION_COOKIE_NAME, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: isSecure
	});
}
