import { parseChapterMoveTree, serializeChapterState } from '$lib/chess/chapter';
import { isValidBoardFen } from '$lib/chess/fen';
import { createMoveTree } from '$lib/chess/moveTree';
import { STARTING_FEN, type MoveTreeState } from '$lib/chess/types';
import { getManagedStudents, type ManagedStudentItem } from '$lib/server/dashboard/queries';
import { execute, nowIso, queryAll, queryFirst } from '$lib/server/db/client';
import { AuthServiceError } from '$lib/types/auth';
import type {
	ClassroomChapterRow,
	ClassroomRow,
	ClassroomStatus,
	ClassroomVisibility,
	User
} from '$lib/types/db';

export interface PreparedClassroomSummary {
	id: string;
	title: string;
	description: string;
	joinCode: string | null;
	status: ClassroomStatus;
	visibility: ClassroomVisibility;
	chapterCount: number;
	updatedAt: string;
}

export interface PrepChapterClientModel {
	id: string;
	title: string;
	startingFen: string;
	moveTree: MoveTreeState;
	coachNotes: string;
}

export interface SavePrepPayload {
	title: string;
	description: string;
	activeChapterId: string | null;
	chapters: PrepChapterClientModel[];
}

export interface PrepClassroomBundle {
	classroom: {
		id: string;
		title: string;
		description: string;
		joinCode: string | null;
		status: ClassroomStatus;
		visibility: ClassroomVisibility;
		activeChapterId: string | null;
	};
	chapters: PrepChapterClientModel[];
	managedStudents: ManagedStudentItem[];
}

export async function requireOwnedClassroom(
	db: D1Database,
	classroomId: string,
	actor: User
): Promise<ClassroomRow> {
	const classroom = await queryFirst<ClassroomRow>(
		db,
		`SELECT * FROM classrooms WHERE id = ?`,
		[classroomId]
	);
	if (!classroom) {
		throw new AuthServiceError(404, 'NOT_FOUND', 'Classroom not found.');
	}
	if (classroom.coach_id !== actor.id && !actor.roles.isAdmin) {
		throw new AuthServiceError(403, 'FORBIDDEN', 'You do not own this classroom.');
	}
	return classroom;
}

export async function listCoachPreparedClassrooms(
	db: D1Database,
	coachId: string
): Promise<PreparedClassroomSummary[]> {
	interface Row {
		id: string;
		title: string;
		description: string;
		join_code: string | null;
		status: ClassroomStatus;
		visibility: ClassroomVisibility;
		chapter_count: number;
		updated_at: string;
	}
	const rows = await queryAll<Row>(
		db,
		`SELECT c.id, c.title, c.description, c.join_code, c.status, c.visibility,
			COUNT(ch.id) AS chapter_count, c.updated_at
		 FROM classrooms c
		 LEFT JOIN classroom_chapters ch ON ch.classroom_id = c.id
		 WHERE c.coach_id = ?
		 GROUP BY c.id
		 ORDER BY COALESCE(c.last_hosted_at, c.updated_at) DESC`,
		[coachId]
	);

	return rows.map((r) => ({
		id: r.id,
		title: r.title,
		description: r.description,
		joinCode: r.join_code,
		status: r.status,
		visibility: r.visibility,
		chapterCount: r.chapter_count,
		updatedAt: r.updated_at
	}));
}

export async function createPreparedClassroom(
	db: D1Database,
	coachId: string,
	rawTitle: string,
	rawDescription = ''
): Promise<{ classroomId: string }> {
	const title = rawTitle.trim().slice(0, 120);
	if (!title) {
		throw new AuthServiceError(400, 'INVALID_INPUT', 'Classroom title is required.');
	}
	const description = rawDescription.trim().slice(0, 500);
	const classroomId = `cls_${crypto.randomUUID()}`;
	const chapterId = `chap_${crypto.randomUUID()}`;
	const now = nowIso();
	const initialTree = createMoveTree(STARTING_FEN);
	const serialized = serializeChapterState(initialTree);

	await execute(
		db,
		`INSERT INTO classrooms (
			id, coach_id, title, description, join_code, visibility, status,
			active_chapter_id, created_at, updated_at
		) VALUES (?, ?, ?, ?, NULL, 'invite_only', 'draft', ?, ?, ?)`,
		[classroomId, coachId, title, description, chapterId, now, now]
	);

	await execute(
		db,
		`INSERT INTO classroom_chapters (
			id, classroom_id, sort_order, title, starting_fen,
			move_tree_json, active_node_id, annotations_json, coach_notes, created_at, updated_at
		) VALUES (?, ?, 0, ?, ?, ?, ?, ?, '', ?, ?)`,
		[
			chapterId,
			classroomId,
			'Chapter 1: Starting Position',
			serialized.startingFen,
			serialized.moveTreeJson,
			serialized.activeNodeId,
			serialized.annotationsJson,
			now,
			now
		]
	);

	return { classroomId };
}

export async function deletePreparedClassroom(
	db: D1Database,
	classroomId: string,
	actor: User
): Promise<void> {
	await requireOwnedClassroom(db, classroomId, actor);
	await execute(db, `DELETE FROM classrooms WHERE id = ?`, [classroomId]);
}

export async function loadPrepClassroomBundle(
	db: D1Database,
	classroomId: string,
	actor: User
): Promise<PrepClassroomBundle> {
	const classroom = await requireOwnedClassroom(db, classroomId, actor);
	const chapterRows = await queryAll<ClassroomChapterRow>(
		db,
		`SELECT * FROM classroom_chapters WHERE classroom_id = ? ORDER BY sort_order ASC`,
		[classroom.id]
	);

	const chapters: PrepChapterClientModel[] =
		chapterRows.length > 0
			? chapterRows.map((ch) => ({
					id: ch.id,
					title: ch.title,
					startingFen: ch.starting_fen,
					moveTree: parseChapterMoveTree(ch.move_tree_json, ch.starting_fen, ch.active_node_id),
					coachNotes: ch.coach_notes
				}))
			: [
					{
						id: `chap_${crypto.randomUUID()}`,
						title: 'Chapter 1: Starting Position',
						startingFen: STARTING_FEN,
						moveTree: createMoveTree(STARTING_FEN),
						coachNotes: ''
					}
				];

	const managedStudents = await getManagedStudents(db, actor);

	return {
		classroom: {
			id: classroom.id,
			title: classroom.title,
			description: classroom.description,
			joinCode: classroom.join_code,
			status: classroom.status,
			visibility: classroom.visibility,
			activeChapterId: classroom.active_chapter_id ?? chapters[0]?.id ?? null
		},
		chapters,
		managedStudents
	};
}

export async function savePrepClassroomSnapshot(
	db: D1Database,
	classroomId: string,
	actor: User,
	payload: SavePrepPayload
): Promise<{ savedAt: string; chapterCount: number }> {
	await requireOwnedClassroom(db, classroomId, actor);

	const title = (payload.title ?? '').trim().slice(0, 120);
	if (!title) {
		throw new AuthServiceError(400, 'INVALID_INPUT', 'Classroom title cannot be empty.');
	}
	const description = (payload.description ?? '').trim().slice(0, 500);

	if (!Array.isArray(payload.chapters) || payload.chapters.length < 1 || payload.chapters.length > 50) {
		throw new AuthServiceError(400, 'INVALID_INPUT', 'Classrooms must contain 1 to 50 chapters.');
	}

	for (const ch of payload.chapters) {
		if (!ch.id || !ch.title.trim()) {
			throw new AuthServiceError(400, 'INVALID_INPUT', 'Every chapter requires an ID and title.');
		}
		if (!isValidBoardFen(ch.startingFen)) {
			throw new AuthServiceError(400, 'INVALID_INPUT', `Invalid starting FEN in "${ch.title}".`);
		}
	}

	const now = nowIso();
	const activeChapterId = payload.chapters.some((c) => c.id === payload.activeChapterId)
		? payload.activeChapterId
		: payload.chapters[0].id;

	await execute(
		db,
		`UPDATE classrooms
		 SET title = ?, description = ?, active_chapter_id = ?, updated_at = ?
		 WHERE id = ?`,
		[title, description, activeChapterId, now, classroomId]
	);

	const existingRows = await queryAll<{ id: string }>(
		db,
		`SELECT id FROM classroom_chapters WHERE classroom_id = ?`,
		[classroomId]
	);
	const keepIds = new Set(payload.chapters.map((c) => c.id));
	for (const row of existingRows) {
		if (!keepIds.has(row.id)) {
			await execute(db, `DELETE FROM classroom_chapters WHERE id = ? AND classroom_id = ?`, [
				row.id,
				classroomId
			]);
		}
	}

	for (let i = 0; i < payload.chapters.length; i += 1) {
		const ch = payload.chapters[i];
		const serialized = serializeChapterState(ch.moveTree);
		await execute(
			db,
			`INSERT INTO classroom_chapters (
				id, classroom_id, sort_order, title, starting_fen,
				move_tree_json, active_node_id, annotations_json, coach_notes, created_at, updated_at
			) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
			ON CONFLICT(id) DO UPDATE SET
				sort_order = excluded.sort_order,
				title = excluded.title,
				starting_fen = excluded.starting_fen,
				move_tree_json = excluded.move_tree_json,
				active_node_id = excluded.active_node_id,
				annotations_json = excluded.annotations_json,
				coach_notes = excluded.coach_notes,
				updated_at = excluded.updated_at`,
			[
				ch.id,
				classroomId,
				i,
				ch.title.trim().slice(0, 120),
				serialized.startingFen,
				serialized.moveTreeJson,
				serialized.activeNodeId,
				serialized.annotationsJson,
				ch.coachNotes ?? '',
				now,
				now
			]
		);
	}

	return { savedAt: now, chapterCount: payload.chapters.length };
}
