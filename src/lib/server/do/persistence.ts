import { parseChapterMoveTree, serializeChapterState } from '$lib/chess/chapter';
import { createMoveTree } from '$lib/chess/moveTree';
import { STARTING_FEN } from '$lib/chess/types';
import { execute, nowIso, queryAll, queryFirst } from '$lib/server/db/client';
import {
	parseClassroomSettings,
	type ClassroomChapterRow,
	type ClassroomRow
} from '$lib/types/db';
import type { ClassroomRoomState, LiveChapterState } from './classroomState';

export const ROOM_STATE_STORAGE_KEY = 'room_state_v1';

export interface StorageAdapter {
	get<T>(key: string): Promise<T | undefined>;
	put<T>(key: string, value: T): Promise<void>;
}

export async function getD1ClassroomFreshness(
	db: D1Database,
	classroomId: string
): Promise<string | null> {
	const classroom = await queryFirst<{ updated_at: string }>(
		db,
		`SELECT updated_at FROM classrooms WHERE id = ?`,
		[classroomId]
	);
	if (!classroom) {
		return null;
	}
	const chapterMax = await queryFirst<{ max_updated: string | null }>(
		db,
		`SELECT MAX(updated_at) AS max_updated FROM classroom_chapters WHERE classroom_id = ?`,
		[classroomId]
	);
	if (chapterMax?.max_updated && chapterMax.max_updated > classroom.updated_at) {
		return chapterMax.max_updated;
	}
	return classroom.updated_at;
}

export async function hydrateRoomStateFromD1(
	db: D1Database,
	classroomId: string
): Promise<ClassroomRoomState | null> {
	const classroom = await queryFirst<ClassroomRow>(
		db,
		`SELECT * FROM classrooms WHERE id = ?`,
		[classroomId]
	);
	if (!classroom) {
		return null;
	}

	const chapterRows = await queryAll<ClassroomChapterRow>(
		db,
		`SELECT * FROM classroom_chapters WHERE classroom_id = ? ORDER BY sort_order ASC`,
		[classroomId]
	);

	let maxUpdatedAt = classroom.updated_at;
	const chapters: LiveChapterState[] = chapterRows.map((row) => {
		if (row.updated_at > maxUpdatedAt) {
			maxUpdatedAt = row.updated_at;
		}
		const parsedTree = parseChapterMoveTree(row.move_tree_json, row.starting_fen, null);
		// Start prepared chapters at root so 'played_only' never spoils future moves on entry.
		const resetTree = { ...parsedTree, activeNodeId: parsedTree.rootId };
		return {
			id: row.id,
			sortOrder: row.sort_order,
			title: row.title,
			startingFen: row.starting_fen,
			moveTree: resetTree,
			coachCursorNodeId: resetTree.rootId,
			coachNotes: row.coach_notes ?? ''
		};
	});

	if (chapters.length === 0) {
		const fallbackTree = createMoveTree(STARTING_FEN);
		chapters.push({
			id: `ch_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`,
			sortOrder: 0,
			title: 'Chapter 1',
			startingFen: STARTING_FEN,
			moveTree: fallbackTree,
			coachCursorNodeId: fallbackTree.rootId,
			coachNotes: ''
		});
	}

	const activeChapterId =
		classroom.active_chapter_id && chapters.some((c) => c.id === classroom.active_chapter_id)
			? classroom.active_chapter_id
			: chapters[0].id;

	return {
		version: 1,
		classroomId: classroom.id,
		joinCode: classroom.join_code ?? '',
		title: classroom.title,
		status: classroom.status,
		visibility: classroom.visibility,
		settings: parseClassroomSettings(classroom.settings_json),
		globalFreeze: false,
		coachActiveChapterId: activeChapterId,
		chapters,
		studentOverrides: {},
		participantNameOverrides: {},
		handsRaised: {},
		chat: [],
		dirty: false,
		syncedAt: maxUpdatedAt
	};
}

export async function loadOrHydrateRoomState(
	db: D1Database,
	storage: StorageAdapter,
	classroomId: string
): Promise<ClassroomRoomState | null> {
	const cached = await storage.get<ClassroomRoomState>(ROOM_STATE_STORAGE_KEY);
	if (cached && cached.classroomId === classroomId) {
		if (!cached.dirty) {
			const d1Freshness = await getD1ClassroomFreshness(db, classroomId);
			if (d1Freshness && d1Freshness > cached.syncedAt) {
				const fresh = await hydrateRoomStateFromD1(db, classroomId);
				if (fresh) {
					await storage.put(ROOM_STATE_STORAGE_KEY, fresh);
				}
				return fresh;
			}
		}
		return cached;
	}

	const hydrated = await hydrateRoomStateFromD1(db, classroomId);
	if (hydrated) {
		await storage.put(ROOM_STATE_STORAGE_KEY, hydrated);
	}
	return hydrated;
}

export async function checkpointRoomStateToD1(
	db: D1Database,
	storage: StorageAdapter,
	state: ClassroomRoomState
): Promise<ClassroomRoomState> {
	const now = nowIso();

	await execute(
		db,
		`UPDATE classrooms
		 SET settings_json = ?, status = ?, active_chapter_id = ?, updated_at = ?
		 WHERE id = ?`,
		[
			JSON.stringify(state.settings),
			state.status,
			state.coachActiveChapterId,
			now,
			state.classroomId
		]
	);

	for (const ch of state.chapters) {
		const serialized = serializeChapterState({
			...ch.moveTree,
			activeNodeId: ch.coachCursorNodeId
		});
		await execute(
			db,
			`INSERT INTO classroom_chapters (
				id, classroom_id, sort_order, title, starting_fen, move_tree_json,
				active_node_id, annotations_json, coach_notes, created_at, updated_at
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
				state.classroomId,
				ch.sortOrder,
				ch.title,
				ch.startingFen,
				serialized.moveTreeJson,
				serialized.activeNodeId,
				serialized.annotationsJson,
				ch.coachNotes,
				now,
				now
			]
		);
	}

	const cleanState: ClassroomRoomState = {
		...state,
		dirty: false,
		syncedAt: now
	};
	await storage.put(ROOM_STATE_STORAGE_KEY, cleanState);
	return cleanState;
}
