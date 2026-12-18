import { queryFirst } from '$lib/server/db/client';
import type { ClassroomRow } from '$lib/types/db';

export const JOIN_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const JOIN_CODE_LENGTH = 6;

const JOIN_CODE_REGEX = new RegExp(`^[${JOIN_CODE_ALPHABET}]{${JOIN_CODE_LENGTH}}$`);

export function normalizeJoinCode(input: string): string {
	return input.trim().replace(/[\s-]+/g, '').toUpperCase();
}

export function isValidJoinCode(code: string): boolean {
	return JOIN_CODE_REGEX.test(code);
}

export function generateRawJoinCode(): string {
	const random = crypto.getRandomValues(new Uint8Array(JOIN_CODE_LENGTH));
	let out = '';
	for (let i = 0; i < JOIN_CODE_LENGTH; i += 1) {
		out += JOIN_CODE_ALPHABET[random[i] % JOIN_CODE_ALPHABET.length];
	}
	return out;
}

export async function generateUniqueJoinCode(db: D1Database, maxAttempts = 10): Promise<string> {
	for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
		const candidate = generateRawJoinCode();
		const existing = await queryFirst<{ id: string }>(
			db,
			`SELECT id FROM classrooms WHERE join_code = ?`,
			[candidate]
		);
		if (!existing) {
			return candidate;
		}
	}
	throw new Error('Failed to generate a unique classroom join code.');
}

export async function resolveClassroomByJoinCode(
	db: D1Database,
	rawCode: string
): Promise<ClassroomRow | null> {
	const normalized = normalizeJoinCode(rawCode);
	if (!isValidJoinCode(normalized)) {
		return null;
	}
	return queryFirst<ClassroomRow>(db, `SELECT * FROM classrooms WHERE join_code = ?`, [normalized]);
}
