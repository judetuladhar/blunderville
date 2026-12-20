import { execute, nowIso, queryAll, queryFirst } from '$lib/server/db/client';
import type { HomeworkSourceType, SqlBool, User } from '$lib/types/db';
import {
	inferHomeworkSourceType,
	type CoachHomeworkAssignmentItem,
	type CoachLibraryItem,
	type HomeworkLinkedStudent,
	type HomeworkWorkspacePayload,
	type StudentHomeworkItem
} from '$lib/types/homework';
import { sanitizeHomeworkHref } from '$lib/utils/links';

export class HomeworkServiceError extends Error {
	readonly status: number;

	constructor(status: number, message: string) {
		super(message);
		this.name = 'HomeworkServiceError';
		this.status = status;
	}
}

const VALID_SOURCE_TYPES = new Set<HomeworkSourceType>([
	'youtube',
	'lichess_study',
	'google_doc',
	'blunderville_game',
	'external'
]);

function normalizeTitle(raw: string): string {
	const clean = raw.trim().slice(0, 140);
	if (clean.length < 2) {
		throw new HomeworkServiceError(400, 'Title must be at least 2 characters.');
	}
	return clean;
}

function validateSafeUrl(rawUrl: string): string {
	const safe = sanitizeHomeworkHref(rawUrl);
	if (!safe) {
		throw new HomeworkServiceError(
			400,
			'Enter a valid http(s) URL or internal /path link.'
		);
	}
	return safe.href;
}

function resolveSourceType(url: string, rawType?: string): HomeworkSourceType {
	if (rawType && VALID_SOURCE_TYPES.has(rawType as HomeworkSourceType)) {
		return rawType as HomeworkSourceType;
	}
	return inferHomeworkSourceType(url);
}

async function assertLinkedStudents(
	db: D1Database,
	coachId: string,
	studentIds: string[]
): Promise<string[]> {
	const unique = Array.from(new Set(studentIds.map((id) => id.trim()).filter(Boolean)));
	if (unique.length === 0) {
		throw new HomeworkServiceError(400, 'Select at least one linked student.');
	}

	const placeholders = unique.map(() => '?').join(', ');
	const rows = await queryAll<{ student_id: string }>(
		db,
		`SELECT student_id FROM coach_students WHERE coach_id = ? AND student_id IN (${placeholders})`,
		[coachId, ...unique]
	);

	if (rows.length !== unique.length) {
		throw new HomeworkServiceError(
			403,
			'You can only assign homework to students linked to your coaching roster.'
		);
	}
	return unique;
}

async function nextSlotOrder(db: D1Database, coachId: string, studentId: string): Promise<number> {
	const row = await queryFirst<{ next_slot: number }>(
		db,
		`SELECT COALESCE(MAX(slot_order), -1) + 1 AS next_slot
		 FROM homework_assignments
		 WHERE coach_id = ? AND student_id = ?`,
		[coachId, studentId]
	);
	return row?.next_slot ?? 0;
}

export async function loadHomeworkWorkspace(
	db: D1Database,
	user: User
): Promise<HomeworkWorkspacePayload> {
	const [libraryRows, coachAssignmentRows, linkedStudentRows, studentAssignmentRows] =
		await Promise.all([
			user.roles.isCoach
				? queryAll<{
						id: string;
						coach_id: string;
						title: string;
						source_type: HomeworkSourceType;
						url: string;
						notes: string;
						created_at: string;
					}>(
						db,
						`SELECT id, coach_id, title, source_type, url, notes, created_at
						 FROM coach_homework_library
						 WHERE coach_id = ? AND student_id IS NULL
						 ORDER BY created_at DESC`,
						[user.id]
					)
				: Promise.resolve([]),
			user.roles.isCoach
				? queryAll<{
						id: string;
						coach_id: string;
						student_id: string;
						student_display_name: string;
						student_username: string;
						slot_order: number;
						title: string;
						source_type: HomeworkSourceType;
						url: string;
						notes: string;
						is_active: SqlBool;
						completed_at: string | null;
						library_item_id: string | null;
						assigned_at: string;
					}>(
						db,
						`SELECT h.id, h.coach_id, h.student_id, u.display_name AS student_display_name,
						        u.username AS student_username, h.slot_order, h.title, h.source_type,
						        h.url, h.notes, h.is_active, h.completed_at, h.library_item_id, h.assigned_at
						 FROM homework_assignments h
						 JOIN users u ON u.id = h.student_id
						 WHERE h.coach_id = ?
						 ORDER BY u.display_name ASC, h.is_active DESC, h.slot_order ASC, h.assigned_at DESC`,
						[user.id]
					)
				: Promise.resolve([]),
			user.roles.isCoach
				? queryAll<HomeworkLinkedStudent>(
						db,
						`SELECT u.id, u.username, u.display_name AS displayName
						 FROM coach_students cs
						 JOIN users u ON u.id = cs.student_id
						 WHERE cs.coach_id = ?
						 ORDER BY u.display_name ASC`,
						[user.id]
					)
				: Promise.resolve([]),
			queryAll<{
				id: string;
				coach_id: string;
				coach_display_name: string;
				coach_username: string;
				slot_order: number;
				title: string;
				source_type: HomeworkSourceType;
				url: string;
				notes: string;
				is_active: SqlBool;
				completed_at: string | null;
				assigned_at: string;
			}>(
				db,
				`SELECT h.id, h.coach_id, u.display_name AS coach_display_name,
				        u.username AS coach_username, h.slot_order, h.title, h.source_type,
				        h.url, h.notes, h.is_active, h.completed_at, h.assigned_at
				 FROM homework_assignments h
				 JOIN users u ON u.id = h.coach_id
				 WHERE h.student_id = ?
				 ORDER BY h.is_active DESC, (h.completed_at IS NOT NULL) ASC, h.slot_order ASC, h.assigned_at DESC`,
				[user.id]
			)
		]);

	const library: CoachLibraryItem[] = libraryRows.map((r) => ({
		id: r.id,
		coachId: r.coach_id,
		title: r.title,
		sourceType: r.source_type,
		url: r.url,
		notes: r.notes,
		createdAt: r.created_at
	}));

	const coachAssignments: CoachHomeworkAssignmentItem[] = coachAssignmentRows.map((r) => ({
		id: r.id,
		coachId: r.coach_id,
		studentId: r.student_id,
		studentDisplayName: r.student_display_name,
		studentUsername: r.student_username,
		slotOrder: r.slot_order,
		title: r.title,
		sourceType: r.source_type,
		url: r.url,
		notes: r.notes ?? '',
		isActive: r.is_active === 1,
		completedAt: r.completed_at ?? null,
		libraryItemId: r.library_item_id,
		assignedAt: r.assigned_at
	}));

	const studentAssignments: StudentHomeworkItem[] = studentAssignmentRows.map((r) => ({
		id: r.id,
		coachId: r.coach_id,
		coachDisplayName: r.coach_display_name,
		coachUsername: r.coach_username,
		slotOrder: r.slot_order,
		title: r.title,
		sourceType: r.source_type,
		url: r.url,
		notes: r.notes ?? '',
		isActive: r.is_active === 1,
		completedAt: r.completed_at ?? null,
		assignedAt: r.assigned_at
	}));

	return {
		library,
		coachAssignments,
		linkedStudents: linkedStudentRows,
		studentAssignments
	};
}

export async function createLibraryItem(
	db: D1Database,
	coach: User,
	input: { title: string; url: string; sourceType?: string; notes?: string }
): Promise<CoachLibraryItem> {
	if (!coach.roles.isCoach) {
		throw new HomeworkServiceError(403, 'Only coaches can manage a homework library.');
	}
	const title = normalizeTitle(input.title);
	const url = validateSafeUrl(input.url);
	const sourceType = resolveSourceType(url, input.sourceType);
	const notes = (input.notes ?? '').trim().slice(0, 500);
	const id = `hwlib_${crypto.randomUUID()}`;
	const now = nowIso();

	await execute(
		db,
		`INSERT INTO coach_homework_library (id, coach_id, student_id, title, source_type, url, notes, created_at)
		 VALUES (?, ?, NULL, ?, ?, ?, ?, ?)`,
		[id, coach.id, title, sourceType, url, notes, now]
	);

	return { id, coachId: coach.id, title, sourceType, url, notes, createdAt: now };
}

export async function updateLibraryItem(
	db: D1Database,
	coach: User,
	itemId: string,
	input: { title: string; url: string; sourceType?: string; notes?: string }
): Promise<void> {
	const existing = await queryFirst<{ coach_id: string }>(
		db,
		`SELECT coach_id FROM coach_homework_library WHERE id = ?`,
		[itemId]
	);
	if (!existing) throw new HomeworkServiceError(404, 'Library item not found.');
	if (existing.coach_id !== coach.id) {
		throw new HomeworkServiceError(403, 'You can only edit your own library items.');
	}

	const title = normalizeTitle(input.title);
	const url = validateSafeUrl(input.url);
	const sourceType = resolveSourceType(url, input.sourceType);
	const notes = (input.notes ?? '').trim().slice(0, 500);

	await execute(
		db,
		`UPDATE coach_homework_library SET title = ?, source_type = ?, url = ?, notes = ? WHERE id = ?`,
		[title, sourceType, url, notes, itemId]
	);
}

export async function deleteLibraryItem(
	db: D1Database,
	coach: User,
	itemId: string
): Promise<void> {
	const existing = await queryFirst<{ coach_id: string }>(
		db,
		`SELECT coach_id FROM coach_homework_library WHERE id = ?`,
		[itemId]
	);
	if (!existing) throw new HomeworkServiceError(404, 'Library item not found.');
	if (existing.coach_id !== coach.id) {
		throw new HomeworkServiceError(403, 'You can only delete your own library items.');
	}
	await execute(db, `DELETE FROM coach_homework_library WHERE id = ?`, [itemId]);
}

export async function assignLibraryToStudents(
	db: D1Database,
	coach: User,
	libraryItemId: string,
	studentIds: string[]
): Promise<number> {
	if (!coach.roles.isCoach) {
		throw new HomeworkServiceError(403, 'Only coaches can assign homework.');
	}
	const item = await queryFirst<{
		id: string;
		coach_id: string;
		title: string;
		source_type: HomeworkSourceType;
		url: string;
		notes: string;
	}>(db, `SELECT id, coach_id, title, source_type, url, notes FROM coach_homework_library WHERE id = ?`, [
		libraryItemId
	]);
	if (!item) throw new HomeworkServiceError(404, 'Library item not found.');
	if (item.coach_id !== coach.id) {
		throw new HomeworkServiceError(403, 'You can only assign from your own homework library.');
	}

	const validStudents = await assertLinkedStudents(db, coach.id, studentIds);
	const now = nowIso();
	for (const studentId of validStudents) {
		const slot = await nextSlotOrder(db, coach.id, studentId);
		await execute(
			db,
			`INSERT INTO homework_assignments (
				id, coach_id, student_id, slot_order, title, source_type, url, assigned_at, is_active, library_item_id, notes
			) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
			[
				`hw_${crypto.randomUUID()}`,
				coach.id,
				studentId,
				slot,
				item.title,
				item.source_type,
				item.url,
				now,
				item.id,
				item.notes ?? ''
			]
		);
	}
	return validStudents.length;
}

export async function createDirectAssignments(
	db: D1Database,
	coach: User,
	studentIds: string[],
	input: { title: string; url: string; sourceType?: string; notes?: string }
): Promise<number> {
	if (!coach.roles.isCoach) {
		throw new HomeworkServiceError(403, 'Only coaches can assign homework.');
	}
	const title = normalizeTitle(input.title);
	const url = validateSafeUrl(input.url);
	const sourceType = resolveSourceType(url, input.sourceType);
	const notes = (input.notes ?? '').trim().slice(0, 500);
	const validStudents = await assertLinkedStudents(db, coach.id, studentIds);

	const now = nowIso();
	for (const studentId of validStudents) {
		const slot = await nextSlotOrder(db, coach.id, studentId);
		await execute(
			db,
			`INSERT INTO homework_assignments (
				id, coach_id, student_id, slot_order, title, source_type, url, assigned_at, is_active, library_item_id, notes
			) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, NULL, ?)`,
			[`hw_${crypto.randomUUID()}`, coach.id, studentId, slot, title, sourceType, url, now, notes]
		);
	}
	return validStudents.length;
}

async function requireOwnedAssignment(
	db: D1Database,
	coach: User,
	assignmentId: string
): Promise<{ id: string; coach_id: string; student_id: string }> {
	const row = await queryFirst<{ id: string; coach_id: string; student_id: string }>(
		db,
		`SELECT id, coach_id, student_id FROM homework_assignments WHERE id = ?`,
		[assignmentId]
	);
	if (!row) throw new HomeworkServiceError(404, 'Homework assignment not found.');
	if (row.coach_id !== coach.id) {
		throw new HomeworkServiceError(403, 'You can only modify your own homework assignments.');
	}
	return row;
}

export async function updateAssignment(
	db: D1Database,
	coach: User,
	assignmentId: string,
	input: { title: string; url: string; sourceType?: string; notes?: string }
): Promise<void> {
	await requireOwnedAssignment(db, coach, assignmentId);
	const title = normalizeTitle(input.title);
	const url = validateSafeUrl(input.url);
	const sourceType = resolveSourceType(url, input.sourceType);
	const notes = (input.notes ?? '').trim().slice(0, 500);

	await execute(
		db,
		`UPDATE homework_assignments SET title = ?, source_type = ?, url = ?, notes = ? WHERE id = ?`,
		[title, sourceType, url, notes, assignmentId]
	);
}

export async function reorderAssignment(
	db: D1Database,
	coach: User,
	assignmentId: string,
	direction: 'up' | 'down'
): Promise<void> {
	const target = await requireOwnedAssignment(db, coach, assignmentId);
	const siblings = await queryAll<{ id: string; slot_order: number }>(
		db,
		`SELECT id, slot_order FROM homework_assignments
		 WHERE coach_id = ? AND student_id = ?
		 ORDER BY slot_order ASC, assigned_at ASC`,
		[coach.id, target.student_id]
	);
	const idx = siblings.findIndex((s) => s.id === assignmentId);
	const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
	if (idx < 0 || swapIdx < 0 || swapIdx >= siblings.length) return;

	const reordered = [...siblings];
	[reordered[idx], reordered[swapIdx]] = [reordered[swapIdx], reordered[idx]];

	for (let i = 0; i < reordered.length; i += 1) {
		await execute(db, `UPDATE homework_assignments SET slot_order = ? WHERE id = ?`, [
			i,
			reordered[i].id
		]);
	}
}

export async function setAssignmentActive(
	db: D1Database,
	coach: User,
	assignmentId: string,
	isActive: boolean
): Promise<void> {
	await requireOwnedAssignment(db, coach, assignmentId);
	await execute(db, `UPDATE homework_assignments SET is_active = ? WHERE id = ?`, [
		isActive ? 1 : 0,
		assignmentId
	]);
}

export async function deleteAssignment(
	db: D1Database,
	coach: User,
	assignmentId: string
): Promise<void> {
	await requireOwnedAssignment(db, coach, assignmentId);
	await execute(db, `DELETE FROM homework_assignments WHERE id = ?`, [assignmentId]);
}

export async function toggleStudentCompletion(
	db: D1Database,
	student: User,
	assignmentId: string,
	completed: boolean
): Promise<void> {
	const row = await queryFirst<{ student_id: string }>(
		db,
		`SELECT student_id FROM homework_assignments WHERE id = ?`,
		[assignmentId]
	);
	if (!row) throw new HomeworkServiceError(404, 'Homework assignment not found.');
	if (row.student_id !== student.id) {
		throw new HomeworkServiceError(403, 'You can only update completion on your own homework.');
	}

	await execute(db, `UPDATE homework_assignments SET completed_at = ? WHERE id = ?`, [
		completed ? nowIso() : null,
		assignmentId
	]);
}
