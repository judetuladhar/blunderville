import { execute, nowIso, queryAll, queryFirst } from '$lib/server/db/client';
import type {
	ClassroomStatus,
	ClassroomVisibility,
	ConnectionRequestKind,
	HomeworkAssignmentRow,
	HomeworkSourceType,
	RoomRole,
	SqlBool,
	User
} from '$lib/types/db';

export const ONLINE_WINDOW_MS = 5 * 60 * 1000;

export interface PendingInvite {
	classroomId: string;
	title: string;
	joinCode: string | null;
	coachDisplayName: string;
	createdAt: string;
}

export interface FriendSummaryItem {
	id: string;
	username: string;
	displayName: string;
	isCoach: boolean;
	isStudent: boolean;
	online: boolean;
	lastSeenAt: string | null;
}

export interface FriendsSummary {
	totalCount: number;
	onlineCount: number;
	coachStudentConnectionCount: number;
	managedStudentCount: number;
	pendingRequestCount: number;
	items: FriendSummaryItem[];
}

export interface ClassroomHistoryItem {
	classroomId: string;
	title: string;
	description: string;
	joinCode: string | null;
	status: ClassroomStatus;
	coachDisplayName: string;
	roleInRoom: RoomRole;
	lastJoinedAt: string;
}

export interface CoachClassroomSummary {
	id: string;
	title: string;
	description: string;
	joinCode: string | null;
	visibility: ClassroomVisibility;
	status: ClassroomStatus;
	lastHostedAt: string | null;
	updatedAt: string;
}

export interface CoachHomeworkSummary {
	managedStudentCount: number;
	assignedCount: number;
	libraryCount?: number;
}

export interface CoachHomeworkOverviewItem {
	id: string;
	studentId: string;
	studentDisplayName: string;
	slotOrder: number;
	title: string;
	sourceType: HomeworkSourceType;
	url: string;
	assignedAt: string;
}

export interface ManagedStudentItem {
	id: string;
	username: string;
	displayName: string;
	parentEmail: string | null;
	chesscomUsername: string | null;
	lichessUsername: string | null;
	coachNote: string | null;
	createdAt: string;
}

export interface StudentHomeworkPreview {
	items: HomeworkAssignmentRow[];
	totalActiveCount: number;
}

export interface PendingConnectionRequestItem {
	id: string;
	requesterId: string;
	requesterDisplayName: string;
	requesterUsername: string;
	kind: ConnectionRequestKind;
	createdAt: string;
}

export interface AdminUserItem {
	id: string;
	username: string;
	displayName: string;
	connectCode: string | null;
	isAdmin: boolean;
	isCoach: boolean;
	isStudent: boolean;
	createdAt: string;
}

export function isUserOnline(lastSeenAt: string | null, nowMs = Date.now()): boolean {
	if (!lastSeenAt) {
		return false;
	}
	const parsed = Date.parse(lastSeenAt);
	if (!Number.isFinite(parsed)) {
		return false;
	}
	return nowMs - parsed <= ONLINE_WINDOW_MS;
}

export async function getPendingInvites(db: D1Database, userId: string): Promise<PendingInvite[]> {
	interface Row {
		classroom_id: string;
		title: string;
		join_code: string | null;
		coach_display_name: string;
		created_at: string;
	}
	const rows = await queryAll<Row>(
		db,
		`SELECT ci.classroom_id, c.title, c.join_code, u.display_name AS coach_display_name, ci.created_at
		 FROM classroom_invites ci
		 JOIN classrooms c ON c.id = ci.classroom_id
		 JOIN users u ON u.id = ci.invited_by_coach_id
		 WHERE ci.student_id = ? AND ci.status = 'pending'
		 ORDER BY ci.created_at DESC`,
		[userId]
	);

	return rows.map((r) => ({
		classroomId: r.classroom_id,
		title: r.title,
		joinCode: r.join_code,
		coachDisplayName: r.coach_display_name,
		createdAt: r.created_at
	}));
}

export async function getFriendsSummary(
	db: D1Database,
	userId: string,
	nowMs = Date.now()
): Promise<FriendsSummary> {
	interface Row {
		id: string;
		username: string;
		display_name: string;
		is_coach: SqlBool;
		is_student: SqlBool;
		last_seen_at: string | null;
	}
	const rows = await queryAll<Row>(
		db,
		`SELECT u.id, u.username, u.display_name, u.is_coach, u.is_student, u.last_seen_at
		 FROM friendships f
		 JOIN users u ON u.id = CASE
			WHEN f.requester_id = ? THEN f.addressee_id
			ELSE f.requester_id
		 END
		 WHERE (f.requester_id = ? OR f.addressee_id = ?) AND f.status = 'accepted'
		 ORDER BY u.last_seen_at DESC, u.display_name ASC`,
		[userId, userId, userId]
	);

	const items: FriendSummaryItem[] = rows.map((r) => ({
		id: r.id,
		username: r.username,
		displayName: r.display_name,
		isCoach: r.is_coach === 1,
		isStudent: r.is_student === 1,
		online: isUserOnline(r.last_seen_at, nowMs),
		lastSeenAt: r.last_seen_at
	}));

	const linkRow = await queryFirst<{ cnt: number }>(
		db,
		`SELECT COUNT(*) AS cnt FROM coach_students WHERE coach_id = ? OR student_id = ?`,
		[userId, userId]
	);
	const studentRow = await queryFirst<{ cnt: number }>(
		db,
		`SELECT COUNT(*) AS cnt FROM coach_students WHERE coach_id = ?`,
		[userId]
	);
	const pendingRow = await queryFirst<{ cnt: number }>(
		db,
		`SELECT COUNT(*) AS cnt FROM connection_requests WHERE target_id = ? AND status = 'pending'`,
		[userId]
	);

	return {
		totalCount: items.length,
		onlineCount: items.filter((item) => item.online).length,
		coachStudentConnectionCount: linkRow?.cnt ?? 0,
		managedStudentCount: studentRow?.cnt ?? 0,
		pendingRequestCount: pendingRow?.cnt ?? 0,
		items
	};
}

export async function getStudentClassroomHistory(
	db: D1Database,
	userId: string
): Promise<ClassroomHistoryItem[]> {
	interface Row {
		classroom_id: string;
		title: string;
		description: string;
		join_code: string | null;
		status: ClassroomStatus;
		coach_display_name: string;
		role_in_room: RoomRole;
		last_joined_at: string;
	}
	const rows = await queryAll<Row>(
		db,
		`SELECT h.classroom_id, c.title, c.description, c.join_code, c.status,
			u.display_name AS coach_display_name, h.role_in_room, h.last_joined_at
		 FROM classroom_participants_history h
		 JOIN classrooms c ON c.id = h.classroom_id
		 JOIN users u ON u.id = c.coach_id
		 WHERE h.user_id = ?
		 ORDER BY h.last_joined_at DESC`,
		[userId]
	);

	return rows.map((r) => ({
		classroomId: r.classroom_id,
		title: r.title,
		description: r.description,
		joinCode: r.join_code,
		status: r.status,
		coachDisplayName: r.coach_display_name,
		roleInRoom: r.role_in_room,
		lastJoinedAt: r.last_joined_at
	}));
}

export async function getCoachClassrooms(
	db: D1Database,
	coachId: string
): Promise<CoachClassroomSummary[]> {
	interface Row {
		id: string;
		title: string;
		description: string;
		join_code: string | null;
		visibility: ClassroomVisibility;
		status: ClassroomStatus;
		last_hosted_at: string | null;
		updated_at: string;
	}
	const rows = await queryAll<Row>(
		db,
		`SELECT id, title, description, join_code, visibility, status, last_hosted_at, updated_at
		 FROM classrooms
		 WHERE coach_id = ?
		 ORDER BY COALESCE(last_hosted_at, updated_at) DESC`,
		[coachId]
	);

	return rows.map((r) => ({
		id: r.id,
		title: r.title,
		description: r.description,
		joinCode: r.join_code,
		visibility: r.visibility,
		status: r.status,
		lastHostedAt: r.last_hosted_at,
		updatedAt: r.updated_at
	}));
}

export async function getStudentHomework(
	db: D1Database,
	studentId: string
): Promise<StudentHomeworkPreview> {
	const items = await queryAll<HomeworkAssignmentRow>(
		db,
		`SELECT * FROM homework_assignments
		 WHERE student_id = ? AND is_active = 1
		 ORDER BY (completed_at IS NOT NULL) ASC, slot_order ASC, assigned_at DESC
		 LIMIT 4`,
		[studentId]
	);
	const countRow = await queryFirst<{ cnt: number }>(
		db,
		`SELECT COUNT(*) AS cnt FROM homework_assignments WHERE student_id = ? AND is_active = 1`,
		[studentId]
	);

	return {
		items,
		totalActiveCount: countRow?.cnt ?? items.length
	};
}

export async function getCoachHomeworkSummary(
	db: D1Database,
	coachId: string
): Promise<CoachHomeworkSummary> {
	const studentCountRow = await queryFirst<{ cnt: number }>(
		db,
		`SELECT COUNT(*) AS cnt FROM coach_students WHERE coach_id = ?`,
		[coachId]
	);
	const homeworkCountRow = await queryFirst<{ cnt: number }>(
		db,
		`SELECT COUNT(*) AS cnt FROM homework_assignments WHERE coach_id = ? AND is_active = 1`,
		[coachId]
	);

	const libraryCountRow = await queryFirst<{ cnt: number }>(
		db,
		`SELECT COUNT(*) AS cnt FROM coach_homework_library WHERE coach_id = ? AND student_id IS NULL`,
		[coachId]
	);

	return {
		managedStudentCount: studentCountRow?.cnt ?? 0,
		assignedCount: homeworkCountRow?.cnt ?? 0,
		libraryCount: libraryCountRow?.cnt ?? 0
	};
}

export async function getCoachAssignedHomeworkOverview(
	db: D1Database,
	coachId: string
): Promise<CoachHomeworkOverviewItem[]> {
	interface Row {
		id: string;
		student_id: string;
		student_display_name: string;
		slot_order: number;
		title: string;
		source_type: HomeworkSourceType;
		url: string;
		assigned_at: string;
	}
	const rows = await queryAll<Row>(
		db,
		`SELECT h.id, h.student_id, u.display_name AS student_display_name,
			h.slot_order, h.title, h.source_type, h.url, h.assigned_at
		 FROM homework_assignments h
		 JOIN users u ON u.id = h.student_id
		 WHERE h.coach_id = ? AND h.is_active = 1
		 ORDER BY u.display_name ASC, h.slot_order ASC`,
		[coachId]
	);

	return rows.map((r) => ({
		id: r.id,
		studentId: r.student_id,
		studentDisplayName: r.student_display_name,
		slotOrder: r.slot_order,
		title: r.title,
		sourceType: r.source_type,
		url: r.url,
		assignedAt: r.assigned_at
	}));
}

export async function recordParticipantHistory(
	db: D1Database,
	classroomId: string,
	userId: string,
	roleInRoom: RoomRole
): Promise<void> {
	const now = nowIso();
	await execute(
		db,
		`INSERT INTO classroom_participants_history (
			classroom_id, user_id, role_in_room, first_joined_at, last_joined_at
		) VALUES (?, ?, ?, ?, ?)
		ON CONFLICT(classroom_id, user_id) DO UPDATE SET
			last_joined_at = excluded.last_joined_at`,
		[classroomId, userId, roleInRoom, now, now]
	);
}

export async function getManagedStudents(
	db: D1Database,
	actor: User
): Promise<ManagedStudentItem[]> {
	interface Row {
		id: string;
		username: string;
		display_name: string;
		parent_email: string | null;
		chesscom_username: string | null;
		lichess_username: string | null;
		coach_note: string | null;
		created_at: string;
	}

	const rows = actor.roles.isAdmin
		? await queryAll<Row>(
				db,
				`SELECT u.id, u.username, u.display_name, u.parent_email,
					u.chesscom_username, u.lichess_username, NULL AS coach_note, u.created_at
				 FROM users u
				 WHERE u.is_student = 1
				 ORDER BY u.display_name ASC`
			)
		: await queryAll<Row>(
				db,
				`SELECT u.id, u.username, u.display_name, u.parent_email,
					u.chesscom_username, u.lichess_username, cs.coach_note, u.created_at
				 FROM coach_students cs
				 JOIN users u ON u.id = cs.student_id
				 WHERE cs.coach_id = ?
				 ORDER BY u.display_name ASC`,
				[actor.id]
			);

	return rows.map((r) => ({
		id: r.id,
		username: r.username,
		displayName: r.display_name,
		parentEmail: r.parent_email,
		chesscomUsername: r.chesscom_username,
		lichessUsername: r.lichess_username,
		coachNote: r.coach_note,
		createdAt: r.created_at
	}));
}

export async function getPendingConnectionRequests(
	db: D1Database,
	userId: string
): Promise<PendingConnectionRequestItem[]> {
	interface Row {
		id: string;
		requester_id: string;
		display_name: string;
		username: string;
		kind: ConnectionRequestKind;
		created_at: string;
	}
	const rows = await queryAll<Row>(
		db,
		`SELECT cr.id, cr.requester_id, u.display_name, u.username, cr.kind, cr.created_at
		 FROM connection_requests cr
		 JOIN users u ON u.id = cr.requester_id
		 WHERE cr.target_id = ? AND cr.status = 'pending'
		 ORDER BY cr.created_at DESC`,
		[userId]
	);

	return rows.map((r) => ({
		id: r.id,
		requesterId: r.requester_id,
		requesterDisplayName: r.display_name,
		requesterUsername: r.username,
		kind: r.kind,
		createdAt: r.created_at
	}));
}

export interface DashboardRatingHighlight {
	platform: string;
	label: string;
	rating: number;
	secondaryLabel?: string;
	secondaryRating?: number;
}

export interface DashboardWorkspaceSnapshot {
	savedStudiesCount: number;
	ratingHighlight: DashboardRatingHighlight | null;
}

export async function getDashboardWorkspaceSnapshot(
	db: D1Database,
	user: User
): Promise<DashboardWorkspaceSnapshot> {
	const [studyCountRow, cacheRows] = await Promise.all([
		queryFirst<{ cnt: number }>(
			db,
			`SELECT COUNT(*) AS cnt FROM saved_studies WHERE user_id = ?`,
			[user.id]
		),
		queryAll<{ platform: string; current_ratings_json: string }>(
			db,
			`SELECT platform, current_ratings_json FROM external_ratings_cache WHERE user_id = ?`,
			[user.id]
		)
	]);

	let ratingHighlight: DashboardRatingHighlight | null = null;
	const priority = ['puzzle', 'rapid', 'blitz', 'bullet'];

	for (const row of cacheRows) {
		try {
			const parsed = JSON.parse(row.current_ratings_json) as Array<{
				control?: string;
				label?: string;
				rating?: number;
			}>;
			if (!Array.isArray(parsed) || parsed.length === 0) {
				continue;
			}
			const sorted = [...parsed].sort(
				(a, b) =>
					(priority.indexOf(a.control ?? '') === -1 ? 99 : priority.indexOf(a.control ?? '')) -
					(priority.indexOf(b.control ?? '') === -1 ? 99 : priority.indexOf(b.control ?? ''))
			);
			const top = sorted[0];
			const second = sorted[1];
			if (top?.rating && top.label) {
				ratingHighlight = {
					platform: row.platform === 'chesscom' ? 'Chess.com' : 'Lichess',
					label: top.label,
					rating: top.rating,
					secondaryLabel: second?.label,
					secondaryRating: second?.rating
				};
				break;
			}
		} catch {
			// Ignore malformed cache JSON
		}
	}

	if (!ratingHighlight) {
		const ct = user.chesstempoRatings;
		const pairs: Array<[string, number | undefined]> = [
			['Puzzle', ct.puzzle],
			['Rapid', ct.rapid],
			['Blitz', ct.blitz],
			['Bullet', ct.bullet]
		];
		const valid = pairs.filter((p): p is [string, number] => typeof p[1] === 'number' && p[1] > 0);
		if (valid.length > 0) {
			ratingHighlight = {
				platform: 'ChessTempo',
				label: valid[0][0],
				rating: valid[0][1],
				secondaryLabel: valid[1]?.[0],
				secondaryRating: valid[1]?.[1]
			};
		}
	}

	return {
		savedStudiesCount: studyCountRow?.cnt ?? 0,
		ratingHighlight
	};
}

export async function getAllUsersForAdmin(db: D1Database): Promise<AdminUserItem[]> {
	interface Row {
		id: string;
		username: string;
		display_name: string;
		connect_code: string | null;
		is_admin: SqlBool;
		is_coach: SqlBool;
		is_student: SqlBool;
		created_at: string;
	}
	const rows = await queryAll<Row>(
		db,
		`SELECT id, username, display_name, connect_code, is_admin, is_coach, is_student, created_at
		 FROM users
		 ORDER BY is_admin DESC, is_coach DESC, display_name ASC`
	);

	return rows.map((r) => ({
		id: r.id,
		username: r.username,
		displayName: r.display_name,
		connectCode: r.connect_code,
		isAdmin: r.is_admin === 1,
		isCoach: r.is_coach === 1,
		isStudent: r.is_student === 1,
		createdAt: r.created_at
	}));
}
