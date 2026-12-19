import { execute, mapUserRow, nowIso, queryFirst } from '$lib/server/db/client';
import {
	AuthServiceError,
	type CreateCoachInput,
	type CreateStudentInput
} from '$lib/types/auth';
import type {
	ConnectionRequestKind,
	ConnectionRequestRow,
	User,
	UserRow
} from '$lib/types/db';
import { generateUniqueConnectCode, isValidConnectCode, normalizeConnectCode } from './connectCode';
import { canManageStudent } from './guards';
import { hashPassword, validatePassword, verifyPassword } from './password';
import { issueRecoveryKeyForUser } from './recovery';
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
	const connectCode = await generateUniqueConnectCode(db);
	const now = nowIso();
	const isStudent = input.alsoStudent ? 1 : 0;

	await execute(
		db,
		`INSERT INTO users (
			id, username, display_name, password_hash, connect_code,
			is_admin, is_coach, is_student, bio,
			created_by_user_id, created_at, updated_at
		) VALUES (?, ?, ?, ?, ?, 0, 1, ?, ?, ?, ?, ?)`,
		[
			id,
			cleanUsername,
			cleanDisplayName,
			passwordHash,
			connectCode,
			isStudent,
			input.bio ?? null,
			actor.id,
			now,
			now
		]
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
	let guardianPinHash: string | null = null;
	const kidModeFlag = input.kidModeEnabled ? 1 : 0;
	if (input.kidModeEnabled) {
		const gpError = validatePassword(input.guardianPassword ?? '');
		if (gpError) {
			throw new AuthServiceError(400, 'INVALID_INPUT', `Adult/Guardian password: ${gpError}`);
		}
		guardianPinHash = await hashPassword((input.guardianPassword ?? '').trim());
	}
	const connectCode = await generateUniqueConnectCode(db);
	const now = nowIso();

	await execute(
		db,
		`INSERT INTO users (
			id, username, display_name, password_hash, connect_code,
			is_admin, is_coach, is_student,
			parent_email, chesscom_username, lichess_username,
			kid_mode_enabled, guardian_pin_hash,
			created_by_user_id, created_at, updated_at
		) VALUES (?, ?, ?, ?, ?, 0, 0, 1, ?, ?, ?, ?, ?, ?, ?, ?)`,
		[
			id,
			cleanUsername,
			cleanDisplayName,
			passwordHash,
			connectCode,
			normalizeOptionalHandle(input.parentEmail),
			normalizeOptionalHandle(input.chesscomUsername),
			normalizeOptionalHandle(input.lichessUsername),
			kidModeFlag,
			guardianPinHash,
			actor.id,
			now,
			now
		]
	);

	if (actor.roles.isCoach) {
		await execute(
			db,
			`INSERT INTO coach_students (coach_id, student_id, coach_note, allow_password_reset, created_at)
			 VALUES (?, ?, ?, 1, ?)`,
			[actor.id, id, normalizeOptionalHandle(input.coachNote), now]
		);
	}

	const created = await queryFirst<UserRow>(db, `SELECT * FROM users WHERE id = ?`, [id]);
	if (!created) {
		throw new Error('Failed to load newly created student account.');
	}
	return mapUserRow(created);
}

export async function issueRecoveryKeyForManagedStudent(
	db: D1Database,
	actor: User,
	studentId: string
): Promise<string> {
	const allowed = await canManageStudent(db, actor, studentId);
	if (!allowed) {
		throw new AuthServiceError(403, 'FORBIDDEN', 'You do not have permission to manage this student.');
	}
	return issueRecoveryKeyForUser(db, studentId);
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

	if (!actor.roles.isAdmin) {
		const link = await queryFirst<{ allow_password_reset: number }>(
			db,
			`SELECT allow_password_reset FROM coach_students WHERE coach_id = ? AND student_id = ?`,
			[actor.id, studentId]
		);
		if (!link || link.allow_password_reset !== 1) {
			throw new AuthServiceError(
				403,
				'FORBIDDEN',
				'This student has not enabled password-reset permission for you.'
			);
		}
	}

	const passwordHash = await hashPassword(newPassword);
	await execute(db, `UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?`, [
		passwordHash,
		nowIso(),
		studentId
	]);

	await invalidateUserSessions(db, studentId);
}

export async function setUserCoachRole(
	db: D1Database,
	actor: User,
	targetUserId: string,
	makeCoach: boolean
): Promise<User> {
	if (!actor.roles.isAdmin) {
		throw new AuthServiceError(403, 'FORBIDDEN', 'Only administrators can change coach roles.');
	}

	const target = await queryFirst<UserRow>(db, `SELECT * FROM users WHERE id = ?`, [targetUserId]);
	if (!target) {
		throw new AuthServiceError(404, 'NOT_FOUND', 'User not found.');
	}

	await execute(db, `UPDATE users SET is_coach = ?, updated_at = ? WHERE id = ?`, [
		makeCoach ? 1 : 0,
		nowIso(),
		targetUserId
	]);

	const updated = await queryFirst<UserRow>(db, `SELECT * FROM users WHERE id = ?`, [targetUserId]);
	if (!updated) {
		throw new Error('Failed to reload updated user.');
	}
	return mapUserRow(updated);
}

export async function unlinkStudentFromCoach(
	db: D1Database,
	actor: User,
	coachId: string,
	studentId: string
): Promise<void> {
	if (!actor.roles.isAdmin && !(actor.roles.isCoach && actor.id === coachId)) {
		throw new AuthServiceError(403, 'FORBIDDEN', 'You do not have permission to unlink this student.');
	}

	await execute(db, `DELETE FROM coach_students WHERE coach_id = ? AND student_id = ?`, [
		coachId,
		studentId
	]);
}

export async function adminLinkCoachStudent(
	db: D1Database,
	actor: User,
	coachId: string,
	studentId: string
): Promise<void> {
	if (!actor.roles.isAdmin) {
		throw new AuthServiceError(403, 'FORBIDDEN', 'Only administrators can assign coach links.');
	}
	if (coachId === studentId) {
		throw new AuthServiceError(400, 'INVALID_INPUT', 'Coach and student must be different users.');
	}

	const coach = await queryFirst<UserRow>(db, `SELECT * FROM users WHERE id = ?`, [coachId]);
	const student = await queryFirst<UserRow>(db, `SELECT * FROM users WHERE id = ?`, [studentId]);
	if (!coach || !student) {
		throw new AuthServiceError(404, 'NOT_FOUND', 'Coach or student account not found.');
	}
	if (coach.is_coach !== 1) {
		throw new AuthServiceError(400, 'INVALID_INPUT', 'Selected coach does not have Coach role.');
	}

	await execute(
		db,
		`INSERT OR IGNORE INTO coach_students (coach_id, student_id, created_at) VALUES (?, ?, ?)`,
		[coachId, studentId, nowIso()]
	);
}

export async function requestConnectionByCode(
	db: D1Database,
	actor: User,
	rawCode: string,
	kind: ConnectionRequestKind
): Promise<ConnectionRequestRow> {
	const code = normalizeConnectCode(rawCode);
	if (!isValidConnectCode(code)) {
		throw new AuthServiceError(400, 'INVALID_INPUT', 'Enter a valid 8-character connect code.');
	}

	const target = await queryFirst<UserRow>(db, `SELECT * FROM users WHERE connect_code = ?`, [code]);
	if (!target) {
		throw new AuthServiceError(404, 'NOT_FOUND', 'No user found with that connect code.');
	}
	if (target.id === actor.id) {
		throw new AuthServiceError(400, 'INVALID_INPUT', 'You cannot connect with your own code.');
	}

	if (kind === 'coach_student' && !actor.roles.isCoach && target.is_coach !== 1) {
		throw new AuthServiceError(
			400,
			'INVALID_INPUT',
			'At least one account must have the Coach role for a coach-student connection.'
		);
	}

	const existing = await queryFirst<ConnectionRequestRow>(
		db,
		`SELECT * FROM connection_requests
		 WHERE ((requester_id = ? AND target_id = ?) OR (requester_id = ? AND target_id = ?))
		   AND kind = ? AND status = 'pending'`,
		[actor.id, target.id, target.id, actor.id, kind]
	);
	if (existing) {
		throw new AuthServiceError(409, 'CONFLICT', 'A pending connection request already exists.');
	}

	const id = `creq_${crypto.randomUUID()}`;
	const now = nowIso();
	await execute(
		db,
		`INSERT INTO connection_requests (id, requester_id, target_id, kind, status, created_at, updated_at)
		 VALUES (?, ?, ?, ?, 'pending', ?, ?)`,
		[id, actor.id, target.id, kind, now, now]
	);

	const created = await queryFirst<ConnectionRequestRow>(
		db,
		`SELECT * FROM connection_requests WHERE id = ?`,
		[id]
	);
	if (!created) {
		throw new Error('Failed to create connection request.');
	}
	return created;
}

export async function respondToConnectionRequest(
	db: D1Database,
	actor: User,
	requestId: string,
	accept: boolean
): Promise<void> {
	const req = await queryFirst<ConnectionRequestRow>(
		db,
		`SELECT * FROM connection_requests WHERE id = ? AND target_id = ? AND status = 'pending'`,
		[requestId, actor.id]
	);
	if (!req) {
		throw new AuthServiceError(404, 'NOT_FOUND', 'Connection request not found.');
	}

	const now = nowIso();
	await execute(db, `UPDATE connection_requests SET status = ?, updated_at = ? WHERE id = ?`, [
		accept ? 'accepted' : 'declined',
		now,
		req.id
	]);

	if (!accept) {
		return;
	}

	if (req.kind === 'friend') {
		await execute(
			db,
			`INSERT OR IGNORE INTO friendships (id, requester_id, addressee_id, status, created_at, updated_at)
			 VALUES (?, ?, ?, 'accepted', ?, ?)`,
			[`fr_${crypto.randomUUID()}`, req.requester_id, req.target_id, now, now]
		);
		return;
	}

	const requester = await queryFirst<UserRow>(db, `SELECT * FROM users WHERE id = ?`, [
		req.requester_id
	]);
	const target = await queryFirst<UserRow>(db, `SELECT * FROM users WHERE id = ?`, [req.target_id]);
	if (!requester || !target) {
		return;
	}

	let coachId: string;
	let studentId: string;
	if (requester.is_coach === 1 && target.is_coach !== 1) {
		coachId = requester.id;
		studentId = target.id;
	} else if (target.is_coach === 1 && requester.is_coach !== 1) {
		coachId = target.id;
		studentId = requester.id;
	} else if (requester.is_coach === 1) {
		coachId = requester.id;
		studentId = target.id;
	} else {
		throw new AuthServiceError(400, 'INVALID_INPUT', 'Neither user has the Coach role.');
	}

	await execute(
		db,
		`INSERT OR IGNORE INTO coach_students (coach_id, student_id, created_at) VALUES (?, ?, ?)`,
		[coachId, studentId, now]
	);
}
