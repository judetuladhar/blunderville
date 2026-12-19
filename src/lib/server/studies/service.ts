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
	const rows = await queryAll<StudyFolderRow>(
		db,
		`SELECT * FROM study_folders
		 WHERE user_id = ?
		 ORDER BY sort_order ASC, name COLLATE NOCASE ASC`,
		[userId]
	);
	return rows.map((r) => ({
		id: r.id,
		name: r.name,
		sortOrder: r.sort_order,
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
		throw new StudyServiceError(400, 'Folder name cannot be empty.');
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

	return { id, name, sortOrder, updatedAt: now };
}

export async function renameUserFolder(
	db: D1Database,
	userId: string,
	folderId: string,
	rawName: string
): Promise<StudyFolderItem> {
	const name = rawName.trim().slice(0, 80);
	if (!name) {
		throw new StudyServiceError(400, 'Folder name cannot be empty.');
	}

	const existing = await queryFirst<StudyFolderRow>(
		db,
		`SELECT * FROM study_folders WHERE id = ? AND user_id = ?`,
		[folderId, userId]
	);
	if (!existing) {
		throw new StudyServiceError(404, 'Folder not found.');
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
		throw new StudyServiceError(404, 'Folder not found.');
	}

	// ON DELETE SET NULL on saved_studies.folder_id moves contained studies to Unfiled.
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
		throw new StudyServiceError(404, 'Target folder not found.');
	}
	return row.id;
}

export async function listUserStudies(db: D1Database, userId: string): Promise<SavedStudySummary[]> {
	const rows = await queryAll<SavedStudyRow>(
		db,
		`SELECT * FROM saved_studies
		 WHERE user_id = ?
		 ORDER BY updated_at DESC`,
		[userId]
	);

	return rows.map((r) => ({
		id: r.id,
		folderId: r.folder_id,
		sourceClassroomId: r.source_classroom_id,
		title: r.title,
		description: r.description,
		chapterCount: parseStudyChapters(r.chapters_json).length,
		updatedAt: r.updated_at
	}));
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

	return {
		id: row.id,
		folderId: row.folder_id,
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
		chapters?: StudyChapter[];
	}
): Promise<SavedStudyDetail> {
	const title = input.title?.trim().slice(0, 120) || 'Untitled Study';
	const description = input.description?.trim().slice(0, 500) ?? '';
	const folderId = await assertOwnedFolder(db, userId, input.folderId);

	const chapters =
		input.chapters && input.chapters.length > 0
			? parseStudyChapters(JSON.stringify(input.chapters))
			: [createBlankStudyChapter(0, 'Chapter 1')];

	const id = `std_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
	const now = nowIso();

	await execute(
		db,
		`INSERT INTO saved_studies (
			id, user_id, folder_id, source_classroom_id, title, description, chapters_json, created_at, updated_at
		) VALUES (?, ?, ?, NULL, ?, ?, ?, ?, ?)`,
		[id, userId, folderId, title, description, JSON.stringify(chapters), now, now]
	);

	return {
		id,
		folderId,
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
	const chapters = parseStudyChapters(JSON.stringify(input.chapters));
	const now = nowIso();

	await execute(
		db,
		`UPDATE saved_studies
		 SET title = ?, description = ?, folder_id = ?, chapters_json = ?, updated_at = ?
		 WHERE id = ? AND user_id = ?`,
		[title, description, folderId, JSON.stringify(chapters), now, studyId, userId]
	);

	return {
		id: existing.id,
		folderId,
		sourceClassroomId: existing.source_classroom_id,
		title,
		description,
		chapters,
		updatedAt: now
	};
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
