import { execute, mapUserRow, nowIso, queryFirst } from '$lib/server/db/client';
import {
	AuthServiceError,
	type CreateCoachInput,
	type CreateStudentInput
} from '$lib/types/auth';
import type { User, UserRow } from '$lib/types/db';
import { canManageStudent } from './guards';
import { hashPassword, validatePassword, verifyPassword } from './password';
import { invalidateUserSessions } from './sessions';

const USERNAME_REGEX = /^[a-zA-Z0-9_.-]{3,32}$/;

function normalizeOptionalHandle(value: string | null | undefined): string | null {
	const trimmed = value?.trim() ?? '';
	return trimmed.length > 0 ? trimmed.slice(0, 64) : null;
}

function validateUsernameAndDisplayName(username: string, displayName: string): {
	cleanUsername: string;
	cleanDisplayName: string;
} {
	const cleanUsername = username.trim();
	const cleanDisplayName = displayName.trim();

	if (!USERNAME_REGEX.test(cleanUsername)) {
		throw new AuthServiceError(
			400,
			'INVALID_INPUT',
			'Username must be 3-32 characters (letters, numbers, _, ., -).'
		);
	}
	if (cleanDisplayName.length < 1 || cleanDisplayName.length > 64) {
		throw new AuthServiceError(
			400,
			'INVALID_INPUT',
			'Display name must be between 1 and 64 characters.'
		);
	}
	return { cleanUsername, cleanDisplayName };
}

export async function authenticateUser(
	db: D1Database,
	username: string,
	password: string
): Promise<User | null> {
	const cleanUsername = username.trim();
	if (!cleanUsername || !password) {
		return null;
	}

	const row = await queryFirst<UserRow>(db, `SELECT * FROM users WHERE username = ?`, [
		cleanUsername
	]);
	if (!row) {
		return null;
	}

	const valid = await verifyPassword(password, row.password_hash);
	if (!valid) {
		return null;
	}

	return mapUserRow(row);
}

export async function createCoachAccount(
	db: D1Database,
	actor: User,
	input: CreateCoachInput
): Promise<User> {
	if (!actor.roles.isAdmin) {
		throw new AuthServiceError(403, 'FORBIDDEN', 'Only administrators can create coach accounts.');
	}

	const { cleanUsername, cleanDisplayName } = validateUsernameAndDisplayName(
		input.username,
		input.displayName
	);
	const pwError = validatePassword(input.password);
	if (pwError) {
		throw new AuthServiceError(400, 'INVALID_INPUT', pwError);
	}

	const existing = await queryFirst<{ id: string }>(
		db,
		`SELECT id FROM users WHERE username = ?`,
		[cleanUsername]
	);
	if (existing) {
		throw new AuthServiceError(409, 'CONFLICT', 'Username is already taken.');
	}

	const id = `user_${crypto.randomUUID()}`;
	const passwordHash = await hashPassword(input.password);
	const now = nowIso();
	const isStudent = input.alsoStudent ? 1 : 0;

	await execute(
		db,
		`INSERT INTO users (
			id, username, display_name, password_hash,
			is_admin, is_coach, is_student, bio,
			created_by_user_id, created_at, updated_at
		) VALUES (?, ?, ?, ?, 0, 1, ?, ?, ?, ?, ?)`,
		[id, cleanUsername, cleanDisplayName, passwordHash, isStudent, input.bio ?? null, actor.id, now, now]
	);

	const created = await queryFirst<UserRow>(db, `SELECT * FROM users WHERE id = ?`, [id]);
	if (!created) {
		throw new Error('Failed to load newly created coach account.');
	}
	return mapUserRow(created);
}

export async function createStudentAccount(
	db: D1Database,
	actor: User,
	input: CreateStudentInput
): Promise<User> {
	if (!actor.roles.isCoach && !actor.roles.isAdmin) {
		throw new AuthServiceError(
			403,
			'FORBIDDEN',
			'Only coaches or administrators can create student accounts.'
		);
	}

	const { cleanUsername, cleanDisplayName } = validateUsernameAndDisplayName(
		input.username,
		input.displayName
	);
	const pwError = validatePassword(input.password);
	if (pwError) {
		throw new AuthServiceError(400, 'INVALID_INPUT', pwError);
	}

	const existing = await queryFirst<{ id: string }>(
		db,
		`SELECT id FROM users WHERE username = ?`,
		[cleanUsername]
	);
	if (existing) {
		throw new AuthServiceError(409, 'CONFLICT', 'Username is already taken.');
	}

	const id = `user_${crypto.randomUUID()}`;
	const passwordHash = await hashPassword(input.password);
	const now = nowIso();

	await execute(
		db,
		`INSERT INTO users (
			id, username, display_name, password_hash,
			is_admin, is_coach, is_student,
			parent_email, chesscom_username, lichess_username,
			created_by_user_id, created_at, updated_at
		) VALUES (?, ?, ?, ?, 0, 0, 1, ?, ?, ?, ?, ?, ?)`,
		[
			id,
			cleanUsername,
			cleanDisplayName,
			passwordHash,
			normalizeOptionalHandle(input.parentEmail),
			normalizeOptionalHandle(input.chesscomUsername),
			normalizeOptionalHandle(input.lichessUsername),
			actor.id,
			now,
			now
		]
	);

	if (actor.roles.isCoach) {
		await execute(
			db,
			`INSERT INTO coach_students (coach_id, student_id, coach_note, created_at)
			 VALUES (?, ?, ?, ?)`,
			[actor.id, id, normalizeOptionalHandle(input.coachNote), now]
		);
	}

	const created = await queryFirst<UserRow>(db, `SELECT * FROM users WHERE id = ?`, [id]);
	if (!created) {
		throw new Error('Failed to load newly created student account.');
	}
	return mapUserRow(created);
}

export async function resetStudentPassword(
	db: D1Database,
	actor: User,
	studentId: string,
	newPassword: string
): Promise<void> {
	const pwError = validatePassword(newPassword);
	if (pwError) {
		throw new AuthServiceError(400, 'INVALID_INPUT', pwError);
	}

	const target = await queryFirst<UserRow>(db, `SELECT * FROM users WHERE id = ?`, [studentId]);
	if (!target) {
		throw new AuthServiceError(404, 'NOT_FOUND', 'Student account not found.');
	}

	const allowed = await canManageStudent(db, actor, studentId);
	if (!allowed) {
		throw new AuthServiceError(
			403,
			'FORBIDDEN',
			'You do not have permission to reset this student password.'
		);
	}

	const passwordHash = await hashPassword(newPassword);
	await execute(db, `UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?`, [
		passwordHash,
		nowIso(),
		studentId
	]);

	await invalidateUserSessions(db, studentId);
}
