import { execute, nowIso, queryAll, queryFirst } from '$lib/server/db/client';
import type { SavedStudyRow, StudyFolderRow } from '$lib/types/db';
import {
	createBlankStudyChapter,
	parseStudyChapters,
	type SavedStudyDetail,
	type SavedStudySummary,
	type StudyChapter,
	type StudyFolderItem
} from '$lib/types/studies';

export class StudyServiceError extends Error {
	readonly status: number;

	constructor(status: number, message: string) {
		super(message);
		this.name = 'StudyServiceError';
		this.status = status;
	}
}

export async function listUserFolders(db: D1Database, userId: string): Promise<StudyFolderItem[]> {
	interface FolderCountRow extends StudyFolderRow {
		item_count: number;
	}
	const rows = await queryAll<FolderCountRow>(
		db,
		`SELECT f.*, COUNT(ci.study_id) AS item_count
		 FROM study_folders f
		 LEFT JOIN collection_items ci ON ci.collection_id = f.id
		 WHERE f.user_id = ?
		 GROUP BY f.id
		 ORDER BY f.sort_order ASC, f.name COLLATE NOCASE ASC`,
		[userId]
	);
	return rows.map((r) => ({
		id: r.id,
		name: r.name,
		sortOrder: r.sort_order,
		itemCount: Number(r.item_count ?? 0),
		updatedAt: r.updated_at
	}));
}

export async function createUserFolder(
	db: D1Database,
	userId: string,
	rawName: string
): Promise<StudyFolderItem> {
	const name = rawName.trim().slice(0, 80);
	if (!name) {
		throw new StudyServiceError(400, 'Collection name cannot be empty.');
	}

	const countRow = await queryFirst<{ cnt: number }>(
		db,
		`SELECT COUNT(*) AS cnt FROM study_folders WHERE user_id = ?`,
		[userId]
	);

	const id = `fld_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
	const sortOrder = countRow?.cnt ?? 0;
	const now = nowIso();

	await execute(
		db,
		`INSERT INTO study_folders (id, user_id, name, parent_folder_id, sort_order, created_at, updated_at)
		 VALUES (?, ?, ?, NULL, ?, ?, ?)`,
		[id, userId, name, sortOrder, now, now]
	);

	return { id, name, sortOrder, itemCount: 0, updatedAt: now };
}

export async function renameUserFolder(
	db: D1Database,
	userId: string,
	folderId: string,
	rawName: string
): Promise<StudyFolderItem> {
	const name = rawName.trim().slice(0, 80);
	if (!name) {
		throw new StudyServiceError(400, 'Collection name cannot be empty.');
	}

	const existing = await queryFirst<StudyFolderRow>(
		db,
		`SELECT * FROM study_folders WHERE id = ? AND user_id = ?`,
		[folderId, userId]
	);
	if (!existing) {
		throw new StudyServiceError(404, 'Collection not found.');
	}

	const now = nowIso();
	await execute(
		db,
		`UPDATE study_folders SET name = ?, updated_at = ? WHERE id = ? AND user_id = ?`,
		[name, now, folderId, userId]
	);

	return {
		id: existing.id,
		name,
		sortOrder: existing.sort_order,
		updatedAt: now
	};
}

export async function deleteUserFolder(
	db: D1Database,
	userId: string,
	folderId: string
): Promise<void> {
	const existing = await queryFirst<{ id: string }>(
		db,
		`SELECT id FROM study_folders WHERE id = ? AND user_id = ?`,
		[folderId, userId]
	);
	if (!existing) {
		throw new StudyServiceError(404, 'Collection not found.');
	}

	await execute(db, `DELETE FROM study_folders WHERE id = ? AND user_id = ?`, [folderId, userId]);
}

async function assertOwnedFolder(
	db: D1Database,
	userId: string,
	folderId: string | null | undefined
): Promise<string | null> {
	const trimmed = folderId?.trim() || null;
	if (!trimmed) return null;
	const row = await queryFirst<{ id: string }>(
		db,
		`SELECT id FROM study_folders WHERE id = ? AND user_id = ?`,
		[trimmed, userId]
	);
	if (!row) {
		throw new StudyServiceError(404, 'Target collection not found.');
	}
	return row.id;
}

async function resolveOwnedCollectionIds(
	db: D1Database,
	userId: string,
	rawIds: string[] | undefined,
	fallbackFolderId?: string | null
): Promise<string[]> {
	const unique = new Set<string>();
	if (Array.isArray(rawIds)) {
		for (const id of rawIds) {
			if (typeof id === 'string' && id.trim()) unique.add(id.trim());
		}
	}
	if (fallbackFolderId?.trim()) {
		unique.add(fallbackFolderId.trim());
	}
	if (unique.size === 0) return [];

	const owned = await queryAll<{ id: string }>(
		db,
		`SELECT id FROM study_folders WHERE user_id = ?`,
		[userId]
	);
	const ownedSet = new Set(owned.map((r) => r.id));
	return [...unique].filter((id) => ownedSet.has(id));
}

async function syncCollectionItems(
	db: D1Database,
	studyId: string,
	collectionIds: string[],
	now: string
): Promise<void> {
	await execute(db, `DELETE FROM collection_items WHERE study_id = ?`, [studyId]);
	for (const colId of collectionIds) {
		await execute(
			db,
			`INSERT OR IGNORE INTO collection_items (collection_id, study_id, added_at) VALUES (?, ?, ?)`,
			[colId, studyId, now]
		);
	}
}

async function getCollectionIdsForStudies(
	db: D1Database,
	userId: string
): Promise<Map<string, string[]>> {
	const rows = await queryAll<{ study_id: string; collection_id: string }>(
		db,
		`SELECT ci.study_id, ci.collection_id
		 FROM collection_items ci
		 JOIN saved_studies s ON s.id = ci.study_id
		 WHERE s.user_id = ?`,
		[userId]
	);
	const map = new Map<string, string[]>();
	for (const r of rows) {
		const list = map.get(r.study_id) ?? [];
		list.push(r.collection_id);
		map.set(r.study_id, list);
	}
	return map;
}

function extractStudyPreview(chapters: StudyChapter[]): {
	previewFen?: string;
	eco?: string;
	players?: string;
} {
	const first = chapters[0];
	if (!first) return {};
	const tree = first.moveTree;
	let cursor = tree.nodes[tree.rootId];
	while (cursor && cursor.childrenIds.length > 0) {
		const next = tree.nodes[cursor.childrenIds[0]];
		if (!next) break;
		cursor = next;
	}
	const previewFen = cursor?.fen ?? first.startingFen;
	const eco = tree.headers?.eco?.trim() || undefined;
	const white = tree.headers?.white?.trim();
	const black = tree.headers?.black?.trim();
	const validWhite = white && white !== '?' ? white : '';
	const validBlack = black && black !== '?' ? black : '';
	const players =
		validWhite && validBlack
			? `${validWhite} vs ${validBlack}`
			: validWhite || validBlack || undefined;
	return { previewFen, eco, players };
}

export async function listUserStudies(db: D1Database, userId: string): Promise<SavedStudySummary[]> {
	const [rows, colMap] = await Promise.all([
		queryAll<SavedStudyRow>(
			db,
			`SELECT * FROM saved_studies WHERE user_id = ? ORDER BY updated_at DESC`,
			[userId]
		),
		getCollectionIdsForStudies(db, userId)
	]);

	return rows.map((r) => {
		const collectionIds = colMap.get(r.id) ?? (r.folder_id ? [r.folder_id] : []);
		const chapters = parseStudyChapters(r.chapters_json);
		const preview = extractStudyPreview(chapters);
		return {
			id: r.id,
			folderId: r.folder_id ?? collectionIds[0] ?? null,
			collectionIds,
			isRecent: r.is_recent === 1,
			sourceClassroomId: r.source_classroom_id,
			title: r.title,
			description: r.description,
			chapterCount: chapters.length,
			updatedAt: r.updated_at,
			...preview
		};
	});
}

export async function getSavedStudyForUser(
	db: D1Database,
	userId: string,
	studyId: string
): Promise<SavedStudyDetail | null> {
	const row = await queryFirst<SavedStudyRow>(
		db,
		`SELECT * FROM saved_studies WHERE id = ? AND user_id = ?`,
		[studyId, userId]
	);
	if (!row) return null;

	const colRows = await queryAll<{ collection_id: string }>(
		db,
		`SELECT collection_id FROM collection_items WHERE study_id = ?`,
		[row.id]
	);
	const collectionIds = colRows.map((c) => c.collection_id);
	if (collectionIds.length === 0 && row.folder_id) {
		collectionIds.push(row.folder_id);
	}

	return {
		id: row.id,
		folderId: row.folder_id ?? collectionIds[0] ?? null,
		collectionIds,
		isRecent: row.is_recent === 1,
		sourceClassroomId: row.source_classroom_id,
		title: row.title,
		description: row.description,
		chapters: parseStudyChapters(row.chapters_json),
		updatedAt: row.updated_at
	};
}

export async function createSavedStudy(
	db: D1Database,
	userId: string,
	input: {
		title?: string;
		description?: string;
		folderId?: string | null;
		collectionIds?: string[];
		isRecent?: boolean;
		chapters?: StudyChapter[];
	}
): Promise<SavedStudyDetail> {
	const title = input.title?.trim().slice(0, 120) || 'Untitled Study';
	const description = input.description?.trim().slice(0, 500) ?? '';
	const folderId = await assertOwnedFolder(db, userId, input.folderId);
	const collectionIds = await resolveOwnedCollectionIds(db, userId, input.collectionIds, folderId);
	const isRecent = Boolean(input.isRecent) && collectionIds.length === 0;

	const chapters =
		input.chapters && input.chapters.length > 0
			? parseStudyChapters(JSON.stringify(input.chapters))
			: [createBlankStudyChapter(0, 'Chapter 1')];

	const id = `std_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
	const now = nowIso();

	await execute(
		db,
		`INSERT INTO saved_studies (
			id, user_id, folder_id, source_classroom_id, is_recent, title, description, chapters_json, created_at, updated_at
		) VALUES (?, ?, ?, NULL, ?, ?, ?, ?, ?, ?)`,
		[
			id,
			userId,
			collectionIds[0] ?? folderId,
			isRecent ? 1 : 0,
			title,
			description,
			JSON.stringify(chapters),
			now,
			now
		]
	);

	if (collectionIds.length > 0) {
		await syncCollectionItems(db, id, collectionIds, now);
	}

	return {
		id,
		folderId: collectionIds[0] ?? folderId,
		collectionIds,
		isRecent,
		sourceClassroomId: null,
		title,
		description,
		chapters,
		updatedAt: now
	};
}

export async function updateSavedStudy(
	db: D1Database,
	userId: string,
	studyId: string,
	input: {
		title: string;
		description: string;
		folderId: string | null;
		collectionIds?: string[];
		chapters: StudyChapter[];
	}
): Promise<SavedStudyDetail> {
	const existing = await queryFirst<SavedStudyRow>(
		db,
		`SELECT * FROM saved_studies WHERE id = ? AND user_id = ?`,
		[studyId, userId]
	);
	if (!existing) {
		throw new StudyServiceError(404, 'Study not found.');
	}

	const title = input.title.trim().slice(0, 120);
	if (!title) {
		throw new StudyServiceError(400, 'Study title cannot be empty.');
	}
	const description = input.description.trim().slice(0, 500);
	const folderId = await assertOwnedFolder(db, userId, input.folderId);
	const collectionIds =
		input.collectionIds !== undefined
			? await resolveOwnedCollectionIds(db, userId, input.collectionIds, folderId)
			: await resolveOwnedCollectionIds(db, userId, undefined, folderId);
	const chapters = parseStudyChapters(JSON.stringify(input.chapters));
	const now = nowIso();
	const nextIsRecent = collectionIds.length > 0 ? 0 : (existing.is_recent ?? 0);

	await execute(
		db,
		`UPDATE saved_studies
		 SET title = ?, description = ?, folder_id = ?, is_recent = ?, chapters_json = ?, updated_at = ?
		 WHERE id = ? AND user_id = ?`,
		[
			title,
			description,
			collectionIds[0] ?? folderId,
			nextIsRecent,
			JSON.stringify(chapters),
			now,
			studyId,
			userId
		]
	);

	if (input.collectionIds !== undefined || folderId !== null) {
		await syncCollectionItems(db, studyId, collectionIds, now);
	}

	return {
		id: existing.id,
		folderId: collectionIds[0] ?? folderId,
		collectionIds,
		isRecent: nextIsRecent === 1,
		sourceClassroomId: existing.source_classroom_id,
		title,
		description,
		chapters,
		updatedAt: now
	};
}

export async function setStudyCollections(
	db: D1Database,
	userId: string,
	studyId: string,
	rawCollectionIds: string[]
): Promise<string[]> {
	const existing = await queryFirst<SavedStudyRow>(
		db,
		`SELECT * FROM saved_studies WHERE id = ? AND user_id = ?`,
		[studyId, userId]
	);
	if (!existing) {
		throw new StudyServiceError(404, 'Study not found.');
	}
	const collectionIds = await resolveOwnedCollectionIds(db, userId, rawCollectionIds);
	const now = nowIso();
	await syncCollectionItems(db, studyId, collectionIds, now);
	await execute(
		db,
		`UPDATE saved_studies SET folder_id = ?, is_recent = ?, updated_at = ? WHERE id = ? AND user_id = ?`,
		[collectionIds[0] ?? null, collectionIds.length > 0 ? 0 : (existing.is_recent ?? 0), now, studyId, userId]
	);
	return collectionIds;
}

export async function duplicateUserStudy(
	db: D1Database,
	userId: string,
	studyId: string
): Promise<SavedStudyDetail> {
	const source = await getSavedStudyForUser(db, userId, studyId);
	if (!source) {
		throw new StudyServiceError(404, 'Study not found.');
	}
	return createSavedStudy(db, userId, {
		title: `${source.title} (Copy)`.slice(0, 120),
		description: source.description,
		folderId: source.folderId,
		collectionIds: source.collectionIds,
		isRecent: source.isRecent && source.collectionIds.length === 0,
		chapters: source.chapters
	});
}

export async function upsertRecentStudy(
	db: D1Database,
	userId: string,
	input: { id?: string | null; title?: string; chapters: StudyChapter[] }
): Promise<SavedStudyDetail> {
	const chapters = parseStudyChapters(JSON.stringify(input.chapters));
	const title = input.title?.trim().slice(0, 120) || 'Recent Analysis';
	const now = nowIso();

	let saved: SavedStudyDetail;
	if (input.id) {
		const existing = await queryFirst<SavedStudyRow>(
			db,
			`SELECT * FROM saved_studies WHERE id = ? AND user_id = ? AND is_recent = 1`,
			[input.id, userId]
		);
		if (existing) {
			await execute(
				db,
				`UPDATE saved_studies SET title = ?, chapters_json = ?, updated_at = ? WHERE id = ? AND user_id = ?`,
				[title, JSON.stringify(chapters), now, existing.id, userId]
			);
			saved = {
				id: existing.id,
				folderId: null,
				collectionIds: [],
				isRecent: true,
				sourceClassroomId: existing.source_classroom_id,
				title,
				description: existing.description,
				chapters,
				updatedAt: now
			};
		} else {
			saved = await createSavedStudy(db, userId, { title, isRecent: true, chapters });
		}
	} else {
		saved = await createSavedStudy(db, userId, { title, isRecent: true, chapters });
	}

	// Auto-prune recent items older than 30 days or beyond the 30 most recent
	const cutoffIso = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
	await execute(
		db,
		`DELETE FROM saved_studies
		 WHERE user_id = ? AND is_recent = 1 AND updated_at < ?
		   AND id NOT IN (SELECT study_id FROM collection_items)`,
		[userId, cutoffIso]
	);

	const recentRows = await queryAll<{ id: string }>(
		db,
		`SELECT id FROM saved_studies
		 WHERE user_id = ? AND is_recent = 1
		   AND id NOT IN (SELECT study_id FROM collection_items)
		 ORDER BY updated_at DESC`,
		[userId]
	);
	if (recentRows.length > 30) {
		for (const stale of recentRows.slice(30)) {
			await execute(db, `DELETE FROM saved_studies WHERE id = ? AND user_id = ?`, [stale.id, userId]);
		}
	}

	return saved;
}

export async function clearRecentStudies(db: D1Database, userId: string): Promise<void> {
	await execute(
		db,
		`DELETE FROM saved_studies
		 WHERE user_id = ? AND is_recent = 1
		   AND id NOT IN (SELECT study_id FROM collection_items)`,
		[userId]
	);
}

export async function deleteSavedStudy(
	db: D1Database,
	userId: string,
	studyId: string
): Promise<void> {
	const existing = await queryFirst<{ id: string }>(
		db,
		`SELECT id FROM saved_studies WHERE id = ? AND user_id = ?`,
		[studyId, userId]
	);
	if (!existing) {
		throw new StudyServiceError(404, 'Study not found.');
	}

	await execute(db, `DELETE FROM saved_studies WHERE id = ? AND user_id = ?`, [studyId, userId]);
}
