import { hashPassword, validatePassword, verifyPassword } from '$lib/server/auth/password';
import { issueRecoveryKeyForUser } from '$lib/server/auth/recovery';
import { execute, mapUserRow, nowIso, queryAll, queryFirst } from '$lib/server/db/client';
import type { ChessTempoRatings, SqlBool, User, UserRow } from '$lib/types/db';
import type { ConnectedCoachConsent, PublicProfileBundle } from '$lib/types/profile';
import {
	getCachedRatingsSnapshot,
	invalidateExternalRatingsCache,
	isValidExternalHandle,
	normalizeExternalHandle,
	syncExternalRatingsForUser
} from './ratings';

export class ProfileServiceError extends Error {
	readonly status: number;

	constructor(status: number, message: string) {
		super(message);
		this.name = 'ProfileServiceError';
		this.status = status;
	}
}

export async function getConnectedCoachesForStudent(
	db: D1Database,
	studentId: string
): Promise<ConnectedCoachConsent[]> {
	interface Row {
		coach_id: string;
		username: string;
		display_name: string;
		allow_password_reset: SqlBool;
		created_at: string;
	}

	const rows = await queryAll<Row>(
		db,
		`SELECT cs.coach_id, u.username, u.display_name, cs.allow_password_reset, cs.created_at
		 FROM coach_students cs
		 JOIN users u ON u.id = cs.coach_id
		 WHERE cs.student_id = ?
		 ORDER BY u.display_name ASC`,
		[studentId]
	);

	return rows.map((r) => ({
		coachId: r.coach_id,
		coachUsername: r.username,
		coachDisplayName: r.display_name,
		allowPasswordReset: r.allow_password_reset === 1,
		createdAt: r.created_at
	}));
}

export async function loadOwnProfileData(db: D1Database, user: User) {
	const [telemetry, connectedCoaches] = await Promise.all([
		getCachedRatingsSnapshot(db, user),
		getConnectedCoachesForStudent(db, user.id)
	]);

	return {
		user,
		telemetry,
		connectedCoaches
	};
}

export async function loadPublicProfileByUsername(
	db: D1Database,
	username: string
): Promise<PublicProfileBundle | null> {
	const row = await queryFirst<UserRow>(db, `SELECT * FROM users WHERE username = ?`, [
		username.trim()
	]);
	if (!row) return null;

	const user = mapUserRow(row);
	const telemetry = await getCachedRatingsSnapshot(db, user);

	return {
		id: user.id,
		username: user.username,
		displayName: user.displayName,
		roles: user.roles,
		bio: user.bio,
		chesscomUsername: user.chesscomUsername,
		lichessUsername: user.lichessUsername,
		chesstempoUsername: user.chesstempoUsername,
		chesstempoRatings: user.chesstempoRatings,
		selfReportedElo: user.selfReportedElo,
		cachedElo: user.cachedElo,
		telemetry,
		createdAt: user.createdAt
	};
}

export async function verifyGuardianIfKidMode(
	db: D1Database,
	userId: string,
	guardianPassword: string | null | undefined
): Promise<UserRow> {
	const row = await queryFirst<UserRow>(db, `SELECT * FROM users WHERE id = ?`, [userId]);
	if (!row) {
		throw new ProfileServiceError(404, 'User account not found.');
	}
	if (row.kid_mode_enabled === 1) {
		const pw = (guardianPassword ?? '').trim();
		if (!pw || !row.guardian_pin_hash || !(await verifyPassword(pw, row.guardian_pin_hash))) {
			throw new ProfileServiceError(
				403,
				'Adult/Guardian password is required while Kid Mode is enabled.'
			);
		}
	}
	return row;
}

export async function updateOwnProfile(
	db: D1Database,
	user: User,
	input: {
		displayName: string;
		bio: string;
		chesscomUsername: string;
		lichessUsername: string;
		chesstempoUsername?: string;
		chesstempoRapid?: string;
		chesstempoBlitz?: string;
		chesstempoBullet?: string;
		chesstempoPuzzle?: string;
		selfReportedElo: string;
		guardianPassword?: string;
	}
): Promise<User> {
	await verifyGuardianIfKidMode(db, user.id, input.guardianPassword);

	const displayName = input.displayName.trim().slice(0, 60);
	if (displayName.length < 2) {
		throw new ProfileServiceError(400, 'Display name must be at least 2 characters.');
	}

	const bio = input.bio.trim().slice(0, 500) || null;
	const chesscomUsername = normalizeExternalHandle(input.chesscomUsername);
	const lichessUsername = normalizeExternalHandle(input.lichessUsername);
	const chesstempoUsername = normalizeExternalHandle(input.chesstempoUsername);

	if (chesscomUsername && !isValidExternalHandle(chesscomUsername)) {
		throw new ProfileServiceError(
			400,
			'Chess.com username must be 2 to 30 letters, numbers, underscores, or hyphens.'
		);
	}
	if (lichessUsername && !isValidExternalHandle(lichessUsername)) {
		throw new ProfileServiceError(
			400,
			'Lichess username must be 2 to 30 letters, numbers, underscores, or hyphens.'
		);
	}
	if (chesstempoUsername && !isValidExternalHandle(chesstempoUsername)) {
		throw new ProfileServiceError(
			400,
			'ChessTempo username must be 2 to 30 letters, numbers, underscores, or hyphens.'
		);
	}

	const chesstempoRatings: ChessTempoRatings = {};
	const ctEntries: Array<[keyof ChessTempoRatings, string | undefined, string]> = [
		['rapid', input.chesstempoRapid, 'ChessTempo Rapid'],
		['blitz', input.chesstempoBlitz, 'ChessTempo Blitz'],
		['bullet', input.chesstempoBullet, 'ChessTempo Bullet'],
		['puzzle', input.chesstempoPuzzle, 'ChessTempo Puzzle']
	];
	for (const [key, raw, label] of ctEntries) {
		const trimmed = (raw ?? '').trim();
		if (!trimmed) continue;
		const parsed = Number(trimmed);
		if (!Number.isInteger(parsed) || parsed < 100 || parsed > 4000) {
			throw new ProfileServiceError(400, `${label} rating must be between 100 and 4000.`);
		}
		chesstempoRatings[key] = parsed;
	}

	let selfReportedElo: number | null = null;
	const eloRaw = input.selfReportedElo.trim();
	if (eloRaw) {
		const parsed = Number(eloRaw);
		if (!Number.isInteger(parsed) || parsed < 100 || parsed > 3500) {
			throw new ProfileServiceError(400, 'Self-reported rating must be between 100 and 3500.');
		}
		selfReportedElo = parsed;
	}

	const lichessChanged =
		(user.lichessUsername ?? '').toLowerCase() !== (lichessUsername ?? '').toLowerCase();
	const chesscomChanged =
		(user.chesscomUsername ?? '').toLowerCase() !== (chesscomUsername ?? '').toLowerCase();

	if (lichessChanged) {
		await invalidateExternalRatingsCache(db, user.id, 'lichess');
	}
	if (chesscomChanged) {
		await invalidateExternalRatingsCache(db, user.id, 'chesscom');
	}

	const now = nowIso();
	await execute(
		db,
		`UPDATE users
		 SET display_name = ?, bio = ?, chesscom_username = ?, lichess_username = ?,
		     chesstempo_username = ?, chesstempo_ratings_json = ?,
		     self_reported_elo = ?, cached_elo = COALESCE(cached_elo, ?), updated_at = ?
		 WHERE id = ?`,
		[
			displayName,
			bio,
			chesscomUsername,
			lichessUsername,
			chesstempoUsername,
			JSON.stringify(chesstempoRatings),
			selfReportedElo,
			selfReportedElo,
			now,
			user.id
		]
	);

	const updated = await queryFirst<UserRow>(db, `SELECT * FROM users WHERE id = ?`, [user.id]);
	if (!updated) {
		throw new ProfileServiceError(404, 'User not found.');
	}
	const mapped = mapUserRow(updated);
	if (lichessChanged || chesscomChanged) {
		try {
			await syncExternalRatingsForUser(db, mapped, { force: true });
		} catch {
			// Best-effort sync; profile save still succeeds offline
		}
	}
	return mapped;
}

export async function changeOwnPassword(
	db: D1Database,
	userId: string,
	currentSessionId: string | null,
	currentPassword: string,
	newPassword: string,
	guardianPassword?: string
): Promise<void> {
	const row = await verifyGuardianIfKidMode(db, userId, guardianPassword);

	const matches = await verifyPassword(currentPassword, row.password_hash);
	if (!matches) {
		throw new ProfileServiceError(403, 'Current password is incorrect.');
	}

	const pwError = validatePassword(newPassword);
	if (pwError) {
		throw new ProfileServiceError(400, pwError);
	}

	const newHash = await hashPassword(newPassword);
	await execute(db, `UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?`, [
		newHash,
		nowIso(),
		userId
	]);

	if (currentSessionId) {
		await execute(db, `DELETE FROM sessions WHERE user_id = ? AND id != ?`, [
			userId,
			currentSessionId
		]);
	} else {
		await execute(db, `DELETE FROM sessions WHERE user_id = ?`, [userId]);
	}
}

export async function setCoachResetConsent(
	db: D1Database,
	studentId: string,
	coachId: string,
	allow: boolean,
	guardianPassword?: string
): Promise<void> {
	const row = await verifyGuardianIfKidMode(db, studentId, guardianPassword);
	if (row.kid_mode_enabled === 1 && !allow && row.created_by_user_id === coachId) {
		throw new ProfileServiceError(
			403,
			'Cannot revoke password reset for your creating coach while Kid Mode is enabled.'
		);
	}

	const existing = await queryFirst<{ coach_id: string }>(
		db,
		`SELECT coach_id FROM coach_students WHERE coach_id = ? AND student_id = ?`,
		[coachId, studentId]
	);
	if (!existing) {
		throw new ProfileServiceError(404, 'Coach connection not found.');
	}

	await execute(
		db,
		`UPDATE coach_students SET allow_password_reset = ? WHERE coach_id = ? AND student_id = ?`,
		[allow ? 1 : 0, coachId, studentId]
	);
}

export async function enableKidMode(
	db: D1Database,
	userId: string,
	guardianPassword: string
): Promise<void> {
	const pw = guardianPassword.trim();
	const pwError = validatePassword(pw);
	if (pwError) {
		throw new ProfileServiceError(400, `Adult/Guardian password: ${pwError}`);
	}

	const row = await queryFirst<UserRow>(db, `SELECT * FROM users WHERE id = ?`, [userId]);
	if (!row) {
		throw new ProfileServiceError(404, 'User account not found.');
	}

	const pinHash = await hashPassword(pw);
	await execute(
		db,
		`UPDATE users SET kid_mode_enabled = 1, guardian_pin_hash = ?, updated_at = ? WHERE id = ?`,
		[pinHash, nowIso(), userId]
	);

	if (row.created_by_user_id) {
		await execute(
			db,
			`UPDATE coach_students SET allow_password_reset = 1 WHERE coach_id = ? AND student_id = ?`,
			[row.created_by_user_id, userId]
		);
	}
}

export async function disableKidMode(
	db: D1Database,
	userId: string,
	guardianPassword: string
): Promise<void> {
	await verifyGuardianIfKidMode(db, userId, guardianPassword);
	await execute(
		db,
		`UPDATE users SET kid_mode_enabled = 0, guardian_pin_hash = NULL, updated_at = ? WHERE id = ?`,
		[nowIso(), userId]
	);
}

export async function regenerateOwnRecoveryKey(
	db: D1Database,
	userId: string,
	guardianPassword?: string
): Promise<string> {
	await verifyGuardianIfKidMode(db, userId, guardianPassword);
	return issueRecoveryKeyForUser(db, userId);
}
