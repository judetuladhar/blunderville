import type { Cookies } from '@sveltejs/kit';
import type { GuestIdentity } from '$lib/types/auth';
import { base64UrlToBytes, bytesToBase64Url, timingSafeEqualBytes } from './password';

export const GUEST_COOKIE_NAME = 'bv_guest';
export const GUEST_TTL_SECONDS = 7 * 24 * 60 * 60;
export const DEV_FALLBACK_AUTH_SECRET = 'blunderville-local-dev-auth-secret-do-not-use-in-prod';

const CHESS_PIECES = ['Pawn', 'Knight', 'Bishop', 'Rook', 'Queen'] as const;
const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

export function resolveAuthSecret(platform: App.Platform | undefined, isDev: boolean): string {
	const primary = platform?.env?.AUTH_SECRET?.trim();
	if (primary && primary.length >= 16) {
		return primary;
	}
	const fallback = platform?.env?.GUEST_SIGNING_SECRET?.trim();
	if (fallback && fallback.length >= 16) {
		return fallback;
	}
	if (isDev) {
		return DEV_FALLBACK_AUTH_SECRET;
	}
	throw new Error(
		'AUTH_SECRET (or GUEST_SIGNING_SECRET) environment secret (>= 16 chars) is required in non-dev environments.'
	);
}

export function generateGuestNickname(): string {
	const rand = crypto.getRandomValues(new Uint8Array(2));
	const piece = CHESS_PIECES[rand[0] % CHESS_PIECES.length];
	const num = 10 + (rand[1] % 90);
	return `Guest ${piece} ${num}`;
}

export function sanitizeGuestDisplayName(rawName: string | undefined | null): string {
	const trimmed = (rawName ?? '').trim().replace(/\s+/g, ' ');
	if (trimmed.length === 0) {
		return generateGuestNickname();
	}
	return trimmed.slice(0, 32);
}

export function createGuestIdentity(displayName?: string | null, now = Date.now()): GuestIdentity {
	const randomId = bytesToBase64Url(crypto.getRandomValues(new Uint8Array(16)));
	return {
		guestId: `guest_${randomId}`,
		displayName: sanitizeGuestDisplayName(displayName),
		createdAt: now
	};
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
	return crypto.subtle.importKey(
		'raw',
		textEncoder.encode(secret),
		{ name: 'HMAC', hash: 'SHA-256' },
		false,
		['sign']
	);
}

export async function signGuestCookie(guest: GuestIdentity, secret: string): Promise<string> {
	const payloadBytes = textEncoder.encode(JSON.stringify(guest));
	const payloadB64 = bytesToBase64Url(payloadBytes);
	const key = await importHmacKey(secret);
	const sigBuffer = await crypto.subtle.sign('HMAC', key, textEncoder.encode(payloadB64));
	const sigB64 = bytesToBase64Url(new Uint8Array(sigBuffer));
	return `${payloadB64}.${sigB64}`;
}

export async function verifyGuestCookie(
	cookieValue: string,
	secret: string
): Promise<GuestIdentity | null> {
	if (!cookieValue || cookieValue.length > 512) {
		return null;
	}
	const dotIdx = cookieValue.indexOf('.');
	if (dotIdx <= 0 || dotIdx !== cookieValue.lastIndexOf('.')) {
		return null;
	}

	const payloadB64 = cookieValue.slice(0, dotIdx);
	const sigB64 = cookieValue.slice(dotIdx + 1);
	const providedSig = base64UrlToBytes(sigB64);
	if (!providedSig) {
		return null;
	}

	const key = await importHmacKey(secret);
	const expectedBuffer = await crypto.subtle.sign('HMAC', key, textEncoder.encode(payloadB64));
	const expectedSig = new Uint8Array(expectedBuffer);

	if (!timingSafeEqualBytes(providedSig, expectedSig)) {
		return null;
	}

	const payloadBytes = base64UrlToBytes(payloadB64);
	if (!payloadBytes) {
		return null;
	}

	try {
		const parsed = JSON.parse(textDecoder.decode(payloadBytes)) as Partial<GuestIdentity>;
		if (
			typeof parsed.guestId !== 'string' ||
			!parsed.guestId.startsWith('guest_') ||
			typeof parsed.displayName !== 'string' ||
			parsed.displayName.trim().length === 0 ||
			typeof parsed.createdAt !== 'number'
		) {
			return null;
		}
		return {
			guestId: parsed.guestId,
			displayName: parsed.displayName.slice(0, 32),
			createdAt: parsed.createdAt
		};
	} catch {
		return null;
	}
}

export function setGuestCookie(cookies: Cookies, signedValue: string, isSecure: boolean): void {
	cookies.set(GUEST_COOKIE_NAME, signedValue, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: isSecure,
		maxAge: GUEST_TTL_SECONDS
	});
}

export function clearGuestCookie(cookies: Cookies, isSecure: boolean): void {
	cookies.delete(GUEST_COOKIE_NAME, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: isSecure
	});
}
