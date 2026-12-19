export const CONNECT_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const CONNECT_CODE_PREFIX = 'BV';
export const CONNECT_CODE_BODY_LENGTH = 6;
export const CONNECT_CODE_LENGTH = CONNECT_CODE_PREFIX.length + CONNECT_CODE_BODY_LENGTH;

const CONNECT_CODE_REGEX = new RegExp(
	`^${CONNECT_CODE_PREFIX}[${CONNECT_CODE_ALPHABET}]{${CONNECT_CODE_BODY_LENGTH}}$`
);

export function normalizeConnectCode(input: string): string {
	return input.trim().replace(/[\s-]+/g, '').toUpperCase();
}

export function isValidConnectCode(code: string): boolean {
	return CONNECT_CODE_REGEX.test(code);
}

export function generateRawConnectCode(): string {
	const random = crypto.getRandomValues(new Uint8Array(CONNECT_CODE_BODY_LENGTH));
	let out = CONNECT_CODE_PREFIX;
	for (let i = 0; i < CONNECT_CODE_BODY_LENGTH; i += 1) {
		out += CONNECT_CODE_ALPHABET[random[i] % CONNECT_CODE_ALPHABET.length];
	}
	return out;
}

export async function generateUniqueConnectCode(db: D1Database, maxAttempts = 10): Promise<string> {
	for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
		const candidate = generateRawConnectCode();
		const existing = await db
			.prepare('SELECT id FROM users WHERE connect_code = ?')
			.bind(candidate)
			.first<{ id: string }>();
		if (!existing) {
			return candidate;
		}
	}
	throw new Error('Failed to generate a unique user connect code.');
}

/**
 * Lazily backfills a connect_code for any pre-existing user missing one.
 */
export async function ensureUserConnectCode(db: D1Database, userId: string): Promise<string> {
	const existing = await db
		.prepare('SELECT connect_code FROM users WHERE id = ?')
		.bind(userId)
		.first<{ connect_code: string | null }>();

	if (existing?.connect_code) {
		return existing.connect_code;
	}

	const code = await generateUniqueConnectCode(db);
	await db
		.prepare('UPDATE users SET connect_code = ? WHERE id = ? AND connect_code IS NULL')
		.bind(code, userId)
		.run();

	const refreshed = await db
		.prepare('SELECT connect_code FROM users WHERE id = ?')
		.bind(userId)
		.first<{ connect_code: string | null }>();

	return refreshed?.connect_code ?? code;
}
