import { isValidConnectCode, normalizeConnectCode } from '$lib/server/auth/connectCode';
import { respondToConnectionRequest } from '$lib/server/auth/provisioning';
import { isUserOnline } from '$lib/server/dashboard/queries';
import { execute, nowIso, queryAll, queryFirst } from '$lib/server/db/client';
import { ProfileServiceError, verifyGuardianIfKidMode } from '$lib/server/profile/service';
import { AuthServiceError } from '$lib/types/auth';
import type { ConnectionRequestKind, ConnectionRequestRow, SqlBool, User, UserRow } from '$lib/types/db';
import type {
	ConnectionDirectoryEntry,
	FriendsDirectoryPayload,
	IncomingConnectionRequest,
	LiveCoachRoomOption,
	OutgoingConnectionRequest
} from '$lib/types/friends';

export class FriendsServiceError extends Error {
	readonly status: number;

	constructor(status: number, message: string) {
		super(message);
		this.name = 'FriendsServiceError';
		this.status = status;
	}
}

interface DirectoryUserRow {
	id: string;
	username: string;
	display_name: string;
	is_coach: SqlBool;
	is_student: SqlBool;
	cached_elo: number | null;
	self_reported_elo: number | null;
	last_seen_at: string | null;
}

export async function loadFriendsDirectory(
	db: D1Database,
	user: User,
	nowMs = Date.now()
): Promise<FriendsDirectoryPayload> {
	const [friendRows, myCoachRows, myStudentRows, incomingRows, outgoingRows, liveRooms] =
		await Promise.all([
			queryAll<DirectoryUserRow>(
				db,
				`SELECT u.id, u.username, u.display_name, u.is_coach, u.is_student,
				        u.cached_elo, u.self_reported_elo, u.last_seen_at
				 FROM friendships f
				 JOIN users u ON u.id = CASE WHEN f.requester_id = ? THEN f.addressee_id ELSE f.requester_id END
				 WHERE (f.requester_id = ? OR f.addressee_id = ?) AND f.status = 'accepted'`,
				[user.id, user.id, user.id]
			),
			queryAll<DirectoryUserRow>(
				db,
				`SELECT u.id, u.username, u.display_name, u.is_coach, u.is_student,
				        u.cached_elo, u.self_reported_elo, u.last_seen_at
				 FROM coach_students cs
				 JOIN users u ON u.id = cs.coach_id
				 WHERE cs.student_id = ?`,
				[user.id]
			),
			queryAll<DirectoryUserRow>(
				db,
				`SELECT u.id, u.username, u.display_name, u.is_coach, u.is_student,
				        u.cached_elo, u.self_reported_elo, u.last_seen_at
				 FROM coach_students cs
				 JOIN users u ON u.id = cs.student_id
				 WHERE cs.coach_id = ?`,
				[user.id]
			),
			queryAll<{
				id: string;
				requester_id: string;
				username: string;
				display_name: string;
				kind: ConnectionRequestKind;
				created_at: string;
			}>(
				db,
				`SELECT cr.id, cr.requester_id, u.username, u.display_name, cr.kind, cr.created_at
				 FROM connection_requests cr
				 JOIN users u ON u.id = cr.requester_id
				 WHERE cr.target_id = ? AND cr.status = 'pending'
				 ORDER BY cr.created_at DESC`,
				[user.id]
			),
			queryAll<{
				id: string;
				target_id: string;
				username: string;
				display_name: string;
				kind: ConnectionRequestKind;
				created_at: string;
			}>(
				db,
				`SELECT cr.id, cr.target_id, u.username, u.display_name, cr.kind, cr.created_at
				 FROM connection_requests cr
				 JOIN users u ON u.id = cr.target_id
				 WHERE cr.requester_id = ? AND cr.status = 'pending'
				 ORDER BY cr.created_at DESC`,
				[user.id]
			),
			user.roles.isCoach
				? queryAll<LiveCoachRoomOption>(
						db,
						`SELECT id, title, join_code AS joinCode
						 FROM classrooms
						 WHERE coach_id = ? AND status = 'live' AND join_code IS NOT NULL
						 ORDER BY updated_at DESC`,
						[user.id]
					)
				: Promise.resolve([])
		]);

	const map = new Map<string, ConnectionDirectoryEntry>();
	const upsert = (
		row: DirectoryUserRow,
		flags: { isFriend?: boolean; isMyCoach?: boolean; isMyStudent?: boolean }
	) => {
		const existing = map.get(row.id);
		if (existing) {
			if (flags.isFriend) existing.isFriend = true;
			if (flags.isMyCoach) existing.isMyCoach = true;
			if (flags.isMyStudent) existing.isMyStudent = true;
			return;
		}
		map.set(row.id, {
			id: row.id,
			username: row.username,
			displayName: row.display_name,
			elo: row.cached_elo ?? row.self_reported_elo ?? null,
			isCoach: row.is_coach === 1,
			isStudent: row.is_student === 1,
			isFriend: Boolean(flags.isFriend),
			isMyCoach: Boolean(flags.isMyCoach),
			isMyStudent: Boolean(flags.isMyStudent),
			online: isUserOnline(row.last_seen_at, nowMs),
			lastSeenAt: row.last_seen_at
		});
	};

	for (const r of friendRows) upsert(r, { isFriend: true });
	for (const r of myCoachRows) upsert(r, { isMyCoach: true });
	for (const r of myStudentRows) upsert(r, { isMyStudent: true });

	const entries = Array.from(map.values()).sort((a, b) => {
		if (a.online !== b.online) return a.online ? -1 : 1;
		return a.displayName.localeCompare(b.displayName);
	});

	const incomingRequests: IncomingConnectionRequest[] = incomingRows.map((r) => ({
		id: r.id,
		requesterId: r.requester_id,
		requesterUsername: r.username,
		requesterDisplayName: r.display_name,
		kind: r.kind,
		createdAt: r.created_at
	}));

	const outgoingRequests: OutgoingConnectionRequest[] = outgoingRows.map((r) => ({
		id: r.id,
		targetId: r.target_id,
		targetUsername: r.username,
		targetDisplayName: r.display_name,
		kind: r.kind,
		createdAt: r.created_at
	}));

	return {
		entries,
		incomingRequests,
		outgoingRequests,
		liveRooms,
		onlineCount: entries.filter((e) => e.online).length,
		friendCount: entries.filter((e) => e.isFriend).length
	};
}

async function guardKidMode(
	db: D1Database,
	userId: string,
	guardianPassword?: string
): Promise<UserRow> {
	try {
		return await verifyGuardianIfKidMode(db, userId, guardianPassword);
	} catch (err) {
		if (err instanceof ProfileServiceError) {
			throw new FriendsServiceError(err.status, err.message);
		}
		throw err;
	}
}

export async function sendConnectionRequest(
	db: D1Database,
	actor: User,
	rawIdentifier: string,
	kind: ConnectionRequestKind,
	guardianPassword?: string
): Promise<ConnectionRequestRow> {
	if (kind === 'coach_student') {
		await guardKidMode(db, actor.id, guardianPassword);
	}

	const cleaned = rawIdentifier.trim().replace(/^@/, '');
	if (!cleaned) {
		throw new FriendsServiceError(400, 'Enter a Connect Code or @username.');
	}

	let target: UserRow | null = null;
	const codeCandidate = normalizeConnectCode(cleaned);
	if (isValidConnectCode(codeCandidate)) {
		target = await queryFirst<UserRow>(db, `SELECT * FROM users WHERE connect_code = ?`, [
			codeCandidate
		]);
	}
	if (!target) {
		target = await queryFirst<UserRow>(db, `SELECT * FROM users WHERE username = ?`, [cleaned]);
	}
	if (!target) {
		throw new FriendsServiceError(404, 'No user found for that Connect Code or username.');
	}
	if (target.id === actor.id) {
		throw new FriendsServiceError(400, 'You cannot send a connection request to yourself.');
	}
	if (kind === 'coach_student' && !actor.roles.isCoach && target.is_coach !== 1) {
		throw new FriendsServiceError(
			400,
			'At least one account must have the Coach role for a coach-student connection.'
		);
	}

	if (kind === 'friend') {
		const existingFriend = await queryFirst<{ id: string }>(
			db,
			`SELECT id FROM friendships
			 WHERE ((requester_id = ? AND addressee_id = ?) OR (requester_id = ? AND addressee_id = ?))
			   AND status = 'accepted'`,
			[actor.id, target.id, target.id, actor.id]
		);
		if (existingFriend) {
			throw new FriendsServiceError(409, 'You are already friends with this user.');
		}
	} else {
		const existingLink = await queryFirst<{ coach_id: string }>(
			db,
			`SELECT coach_id FROM coach_students
			 WHERE (coach_id = ? AND student_id = ?) OR (coach_id = ? AND student_id = ?)`,
			[actor.id, target.id, target.id, actor.id]
		);
		if (existingLink) {
			throw new FriendsServiceError(409, 'This coach-student connection already exists.');
		}
	}

	const existingReq = await queryFirst<ConnectionRequestRow>(
		db,
		`SELECT * FROM connection_requests
		 WHERE ((requester_id = ? AND target_id = ?) OR (requester_id = ? AND target_id = ?))
		   AND kind = ? AND status = 'pending'`,
		[actor.id, target.id, target.id, actor.id, kind]
	);
	if (existingReq) {
		throw new FriendsServiceError(409, 'A pending request already exists.');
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
	if (!created) throw new Error('Failed to create connection request.');
	return created;
}

export async function respondToIncomingRequest(
	db: D1Database,
	actor: User,
	requestId: string,
	accept: boolean,
	guardianPassword?: string
): Promise<void> {
	const req = await queryFirst<ConnectionRequestRow>(
		db,
		`SELECT * FROM connection_requests WHERE id = ? AND target_id = ? AND status = 'pending'`,
		[requestId, actor.id]
	);
	if (!req) {
		throw new FriendsServiceError(404, 'Connection request not found.');
	}
	if (req.kind === 'coach_student') {
		await guardKidMode(db, actor.id, guardianPassword);
	}

	try {
		await respondToConnectionRequest(db, actor, requestId, accept);
	} catch (err) {
		if (err instanceof AuthServiceError) {
			throw new FriendsServiceError(err.status, err.message);
		}
		throw err;
	}
}

export async function cancelOutgoingRequest(
	db: D1Database,
	actor: User,
	requestId: string
): Promise<void> {
	const existing = await queryFirst<{ id: string }>(
		db,
		`SELECT id FROM connection_requests WHERE id = ? AND requester_id = ? AND status = 'pending'`,
		[requestId, actor.id]
	);
	if (!existing) {
		throw new FriendsServiceError(404, 'Outgoing request not found.');
	}
	await execute(db, `DELETE FROM connection_requests WHERE id = ?`, [requestId]);
}

export async function removeFriendConnection(
	db: D1Database,
	actor: User,
	targetUserId: string,
	guardianPassword?: string
): Promise<void> {
	await guardKidMode(db, actor.id, guardianPassword);
	await execute(
		db,
		`DELETE FROM friendships
		 WHERE (requester_id = ? AND addressee_id = ?) OR (requester_id = ? AND addressee_id = ?)`,
		[actor.id, targetUserId, targetUserId, actor.id]
	);
}

export async function unlinkCoachOrStudent(
	db: D1Database,
	actor: User,
	targetUserId: string,
	guardianPassword?: string
): Promise<void> {
	const row = await guardKidMode(db, actor.id, guardianPassword);
	if (row.kid_mode_enabled === 1 && row.created_by_user_id === targetUserId) {
		throw new FriendsServiceError(
			403,
			'Cannot unlink your creating coach while Kid Mode is enabled.'
		);
	}
	await execute(
		db,
		`DELETE FROM coach_students
		 WHERE (coach_id = ? AND student_id = ?) OR (coach_id = ? AND student_id = ?)`,
		[actor.id, targetUserId, targetUserId, actor.id]
	);
}

export async function inviteUserToLiveRoom(
	db: D1Database,
	coach: User,
	classroomId: string,
	targetUserId: string
): Promise<{ classroomTitle: string; joinCode: string }> {
	if (!coach.roles.isCoach) {
		throw new FriendsServiceError(403, 'Only coaches can send classroom invites.');
	}
	if (!targetUserId || targetUserId === coach.id) {
		throw new FriendsServiceError(400, 'Select a valid player to invite.');
	}
	const room = await queryFirst<{ id: string; title: string; join_code: string | null }>(
		db,
		`SELECT id, title, join_code FROM classrooms
		 WHERE id = ? AND coach_id = ? AND status = 'live' AND join_code IS NOT NULL`,
		[classroomId, coach.id]
	);
	if (!room || !room.join_code) {
		throw new FriendsServiceError(404, 'Live classroom not found.');
	}
	const target = await queryFirst<{ id: string }>(db, `SELECT id FROM users WHERE id = ?`, [
		targetUserId
	]);
	if (!target) {
		throw new FriendsServiceError(404, 'Target user not found.');
	}

	await execute(
		db,
		`INSERT INTO classroom_invites (classroom_id, student_id, invited_by_coach_id, status, created_at)
		 VALUES (?, ?, ?, 'pending', ?)
		 ON CONFLICT(classroom_id, student_id) DO UPDATE SET
			status = 'pending',
			invited_by_coach_id = excluded.invited_by_coach_id,
			created_at = excluded.created_at`,
		[room.id, targetUserId, coach.id, nowIso()]
	);

	return { classroomTitle: room.title, joinCode: room.join_code };
}
