export const PBKDF2_ITERATIONS = 100_000;
export const SALT_BYTES = 16;
export const KEY_BYTES = 32;
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

const HASH_PREFIX = 'pbkdf2_sha256';
const textEncoder = new TextEncoder();

export function bytesToBase64Url(bytes: Uint8Array): string {
	let binary = '';
	for (let i = 0; i < bytes.length; i += 1) {
		binary += String.fromCharCode(bytes[i]);
	}
	return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function base64UrlToBytes(input: string): Uint8Array | null {
	if (!/^[A-Za-z0-9_-]+$/.test(input)) {
		return null;
	}
	const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (input.length % 4)) % 4);
	try {
		const binary = atob(padded);
		const out = new Uint8Array(binary.length);
		for (let i = 0; i < binary.length; i += 1) {
			out[i] = binary.charCodeAt(i);
		}
		return out;
	} catch {
		return null;
	}
}

export function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
	if (a.length !== b.length) {
		return false;
	}
	let diff = 0;
	for (let i = 0; i < a.length; i += 1) {
		diff |= a[i] ^ b[i];
	}
	return diff === 0;
}

export function validatePassword(password: string): string | null {
	if (typeof password !== 'string') {
		return 'Password must be a string.';
	}
	if (password.length < PASSWORD_MIN_LENGTH) {
		return `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`;
	}
	if (password.length > PASSWORD_MAX_LENGTH) {
		return `Password must be at most ${PASSWORD_MAX_LENGTH} characters.`;
	}
	return null;
}

async function derivePbkdf2Key(
	password: string,
	salt: Uint8Array,
	iterations: number
): Promise<Uint8Array> {
	const keyMaterial = await crypto.subtle.importKey(
		'raw',
		textEncoder.encode(password),
		'PBKDF2',
		false,
		['deriveBits']
	);

	const saltCopy = new Uint8Array(salt.byteLength);
	saltCopy.set(salt);

	const bits = await crypto.subtle.deriveBits(
		{
			name: 'PBKDF2',
			salt: saltCopy,
			iterations,
			hash: 'SHA-256'
		},
		keyMaterial,
		KEY_BYTES * 8
	);

	return new Uint8Array(bits);
}

export async function hashPassword(password: string): Promise<string> {
	const validationError = validatePassword(password);
	if (validationError) {
		throw new Error(validationError);
	}

	const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
	const derived = await derivePbkdf2Key(password, salt, PBKDF2_ITERATIONS);

	return `${HASH_PREFIX}$${PBKDF2_ITERATIONS}$${bytesToBase64Url(salt)}$${bytesToBase64Url(derived)}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
	if (
		typeof password !== 'string' ||
		password.length === 0 ||
		password.length > PASSWORD_MAX_LENGTH
	) {
		return false;
	}

	const parts = storedHash.split('$');
	if (parts.length !== 4 || parts[0] !== HASH_PREFIX) {
		return false;
	}

	const iterations = Number(parts[1]);
	if (!Number.isInteger(iterations) || iterations < 1 || iterations > PBKDF2_ITERATIONS) {
		return false;
	}

	const salt = base64UrlToBytes(parts[2]);
	const expectedKey = base64UrlToBytes(parts[3]);
	if (!salt || !expectedKey || expectedKey.length !== KEY_BYTES) {
		return false;
	}

	const derived = await derivePbkdf2Key(password, salt, iterations);
	return timingSafeEqualBytes(derived, expectedKey);
}
