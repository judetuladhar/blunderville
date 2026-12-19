import { execute, nowIso, queryFirst } from '$lib/server/db/client';
import { AuthServiceError } from '$lib/types/auth';
import type { UserRow } from '$lib/types/db';
import { hashPassword, validatePassword, verifyPassword } from './password';
import { invalidateUserSessions } from './sessions';

const RECOVERY_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRecoveryKey(): string {
	const bytes = new Uint8Array(12);
	crypto.getRandomValues(bytes);
	const chars = Array.from(bytes, (b) => RECOVERY_ALPHABET[b % RECOVERY_ALPHABET.length]).join('');
	return `BV-${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8, 12)}`;
}

export function normalizeRecoveryKey(raw: string): string {
	return raw.trim().toUpperCase();
}

export async function issueRecoveryKeyForUser(db: D1Database, userId: string): Promise<string> {
	const key = generateRecoveryKey();
	const hash = await hashPassword(key);
	await execute(db, `UPDATE users SET recovery_key_hash = ?, updated_at = ? WHERE id = ?`, [
		hash,
		nowIso(),
		userId
	]);
	return key;
}

export async function recoverPasswordWithKey(
	db: D1Database,
	username: string,
	keyOrGuardianPw: string,
	newPassword: string
): Promise<void> {
	const cleanUsername = username.trim();
	const rawSecret = keyOrGuardianPw.trim();
	if (!cleanUsername || !rawSecret) {
		throw new AuthServiceError(400, 'INVALID_INPUT', 'Enter your username and recovery key.');
	}

	const pwError = validatePassword(newPassword);
	if (pwError) {
		throw new AuthServiceError(400, 'INVALID_INPUT', pwError);
	}

	const row = await queryFirst<UserRow>(db, `SELECT * FROM users WHERE username = ?`, [
		cleanUsername
	]);
	if (!row) {
		throw new AuthServiceError(400, 'INVALID_RECOVERY', 'Invalid username or recovery key.');
	}

	const normalizedKey = normalizeRecoveryKey(rawSecret);
	let authorized = false;

	if (row.recovery_key_hash && (await verifyPassword(normalizedKey, row.recovery_key_hash))) {
		authorized = true;
	} else if (
		row.kid_mode_enabled === 1 &&
		row.guardian_pin_hash &&
		(await verifyPassword(rawSecret, row.guardian_pin_hash))
	) {
		authorized = true;
	}

	if (!authorized) {
		const status = row.kid_mode_enabled === 1 ? 403 : 400;
		throw new AuthServiceError(status, 'INVALID_RECOVERY', 'Invalid username or recovery key.');
	}

	const nextHash = await hashPassword(newPassword);
	await execute(db, `UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?`, [
		nextHash,
		nowIso(),
		row.id
	]);
	await invalidateUserSessions(db, row.id);
}
