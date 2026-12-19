import { parseChapterMoveTree } from '$lib/chess/chapter';
import { createMoveTree, pruneMoveTreeAfterActive } from '$lib/chess/moveTree';
import { execute, nowIso, queryAll, queryFirst } from '$lib/server/db/client';
import {
	parseClassroomSettings,
	type ClassroomChapterRow,
	type ClassroomRow,
	type LessonNoteRow
} from '$lib/types/db';
import type { LiveChapterProjection, LiveRoleInRoom } from '$lib/types/live';

const MAX_NOTE_LENGTH = 20_000;

export async function getLessonNote(
	db: D1Database,
	classroomId: string,
	userId: string
): Promise<{ contentMd: string; updatedAt: string | null }> {
	const row = await queryFirst<LessonNoteRow>(
		db,
		`SELECT * FROM lesson_notes WHERE classroom_id = ? AND user_id = ?`,
		[classroomId, userId]
	);
	return {
		contentMd: row?.content_md ?? '',
		updatedAt: row?.updated_at ?? null
	};
}

export async function saveLessonNote(
	db: D1Database,
	classroomId: string,
	userId: string,
	contentMd: string
): Promise<{ contentMd: string; updatedAt: string }> {
	const normalized = contentMd.slice(0, MAX_NOTE_LENGTH);
	const now = nowIso();

	await execute(
		db,
		`INSERT INTO lesson_notes (classroom_id, user_id, content_md, updated_at)
		 VALUES (?, ?, ?, ?)
		 ON CONFLICT(classroom_id, user_id) DO UPDATE SET
			content_md = excluded.content_md,
			updated_at = excluded.updated_at`,
		[classroomId, userId, normalized, now]
	);

	return {
		contentMd: normalized,
		updatedAt: now
	};
}

export async function cloneClassroomToStudy(
	db: D1Database,
	classroom: ClassroomRow,
	userId: string,
	roleInRoom: LiveRoleInRoom,
	options?: {
		liveStatus?: ClassroomRow['status'];
		liveProjectedChapters?: LiveChapterProjection[];
	}
): Promise<{ studyId: string }> {
	const effectiveStatus = options?.liveStatus ?? classroom.status;
	let chaptersToSave: LiveChapterProjection[];

	if (effectiveStatus === 'live' && roleInRoom !== 'coach' && options?.liveProjectedChapters) {
		chaptersToSave = options.liveProjectedChapters.map((ch) => ({
			id: ch.id,
			sortOrder: ch.sortOrder,
			title: ch.title,
			startingFen: ch.startingFen,
			moveTree: ch.moveTree
		}));
	} else {
		const rows = await queryAll<ClassroomChapterRow>(
			db,
			`SELECT * FROM classroom_chapters WHERE classroom_id = ? ORDER BY sort_order ASC`,
			[classroom.id]
		);
		const settings = parseClassroomSettings(classroom.settings_json);

		chaptersToSave = rows.map((row) => {
			const fullTree = parseChapterMoveTree(row.move_tree_json, row.starting_fen, row.active_node_id);

			if (roleInRoom === 'coach') {
				return {
					id: row.id,
					sortOrder: row.sort_order,
					title: row.title,
					startingFen: row.starting_fen,
					moveTree: fullTree,
					coachNotes: row.coach_notes ?? ''
				};
			}

			if (effectiveStatus === 'live') {
				if (settings.studentMoveVisibility === 'hidden') {
					const active = fullTree.nodes[fullTree.rootId];
					return {
						id: row.id,
						sortOrder: row.sort_order,
						title: row.title,
						startingFen: row.starting_fen,
						moveTree: createMoveTree(active?.fen ?? row.starting_fen)
					};
				}
				if (settings.studentMoveVisibility === 'played_only') {
					return {
						id: row.id,
						sortOrder: row.sort_order,
						title: row.title,
						startingFen: row.starting_fen,
						moveTree: pruneMoveTreeAfterActive({
							...fullTree,
							activeNodeId: fullTree.rootId
						}).tree
					};
				}
			}

			// Ended classroom (or live with 'full'): full moveTree without coachNotes
			return {
				id: row.id,
				sortOrder: row.sort_order,
				title: row.title,
				startingFen: row.starting_fen,
				moveTree: fullTree
			};
		});
	}

	const studyId = `std_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
	const now = nowIso();

	await execute(
		db,
		`INSERT INTO saved_studies (
			id, user_id, folder_id, source_classroom_id, title, description, chapters_json, created_at, updated_at
		) VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?)`,
		[
			studyId,
			userId,
			classroom.id,
			classroom.title,
			classroom.description,
			JSON.stringify(chaptersToSave),
			now,
			now
		]
	);

	return { studyId };
}
