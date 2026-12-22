// @vitest-environment node
import { readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { serializeChapterState } from '$lib/chess/chapter';
import {
	playMoveOnTree,
	setNodeAnnotations,
	setNodeComment,
	setNodeGlyph,
	stepToEnd
} from '$lib/chess/moveTree';
import { importPgn } from '$lib/chess/pgn';
import { EMPTY_ANNOTATIONS, STARTING_FEN } from '$lib/chess/types';
import { authenticateUser, createCoachAccount } from '$lib/server/auth/provisioning';
import { cloneClassroomToStudy } from '$lib/server/rooms/notesAndClone';
import {
	clearRecentStudies,
	createUserFolder,
	duplicateUserStudy,
	getSavedStudyForUser,
	listUserFolders,
	listUserStudies,
	setStudyCollections,
	upsertRecentStudy
} from '$lib/server/studies/service';
import type { ClassroomRow } from '$lib/types/db';
import { POST as createStudyPost } from '../api/studies/+server';
import {
	DELETE as deleteStudyDel,
	GET as getStudyGet,
	PUT as updateStudyPut
} from '../api/studies/[id]/+server';
import {
	DELETE as deleteFolderDel,
	PATCH as renameFolderPatch,
	POST as createFolderPost
} from '../api/study-folders/+server';

const MIGRATION_0001 = readFileSync('migrations/0001_initial_schema.sql', 'utf8');
const MIGRATION_0002 = readFileSync('migrations/0002_collections_and_homework_v2.sql', 'utf8');
const MIGRATION_0003 = readFileSync('migrations/0003_profile_consent_and_elo.sql', 'utf8');
const MIGRATION_0004 = readFileSync('migrations/0004_guardian_and_recovery.sql', 'utf8');
const MIGRATION_0005 = readFileSync('migrations/0005_homework_completion.sql', 'utf8');
const MIGRATION_0006 = readFileSync('migrations/0006_chesstempo_profile.sql', 'utf8');
const MIGRATION_0007 = readFileSync('migrations/0007_collections_many_to_many.sql', 'utf8');
const MIGRATION_0008 = readFileSync('migrations/0008_streaks_and_daily_puzzle.sql', 'utf8');
const SEED_SQL = readFileSync('scripts/seed-local.sql', 'utf8');

function createTestEnv(): { platform: App.Platform; sqlite: DatabaseSync } {
	const sqlite = new DatabaseSync(':memory:');
	sqlite.exec('PRAGMA foreign_keys = ON;');
	sqlite.exec(MIGRATION_0001);
	sqlite.exec(MIGRATION_0002);
	sqlite.exec(MIGRATION_0003);
	sqlite.exec(MIGRATION_0004);
	sqlite.exec(MIGRATION_0005);
	sqlite.exec(MIGRATION_0006);
	sqlite.exec(MIGRATION_0007);
	sqlite.exec(MIGRATION_0008);
	sqlite.exec(SEED_SQL);

	const makeStmt = (sql: string, bound: SQLInputValue[] = []) => ({
		bind(...params: unknown[]) {
			return makeStmt(sql, params as SQLInputValue[]);
		},
		async first<T>() {
			const row = sqlite.prepare(sql).get(...bound) as T | undefined;
			return row ?? null;
		},
		async all<T>() {
			const results = sqlite.prepare(sql).all(...bound) as T[];
			return { results, success: true, meta: {} };
		},
		async run() {
			const info = sqlite.prepare(sql).run(...bound);
			return { success: true, meta: { changes: info.changes } };
		}
	});

	const db = {
		prepare(sql: string) {
			return makeStmt(sql);
		}
	} as unknown as D1Database;

	const platform = {
		env: {
			DB: db,
			CLASSROOM_DO: {} as DurableObjectNamespace,
			ASSETS: {} as Fetcher
		},
		ctx: {} as ExecutionContext,
		caches: {} as CacheStorage
	};

	return { platform, sqlite };
}

describe('Saved Studies & Folders (/analysis workspace & APIs)', () => {
	it('supports folder CRUD and moves studies back to Unfiled when folder is deleted', async () => {
		const { platform } = createTestEnv();
		const db = platform.env.DB;
		const student = (await authenticateUser(db, 'student_alex', 'blunderville-dev-123'))!;

		const createFolderRes = await createFolderPost({
			request: new Request('http://localhost/api/study-folders', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ name: 'Openings' })
			}),
			locals: { user: student, sessionId: 's1', guest: null },
			platform
		} as unknown as Parameters<typeof createFolderPost>[0]);
		expect(createFolderRes.status).toBe(201);
		const { folder } = (await createFolderRes.json()) as { folder: { id: string; name: string } };
		expect(folder.name).toBe('Openings');

		const renameRes = await renameFolderPatch({
			request: new Request('http://localhost/api/study-folders', {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ id: folder.id, name: 'Sicilian Prep' })
			}),
			locals: { user: student, sessionId: 's1', guest: null },
			platform
		} as unknown as Parameters<typeof renameFolderPatch>[0]);
		expect(renameRes.status).toBe(200);

		// Create study inside folder
		const studyRes = await createStudyPost({
			request: new Request('http://localhost/api/studies', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ title: 'Najdorf 6.Bg5', folderId: folder.id })
			}),
			locals: { user: student, sessionId: 's1', guest: null },
			platform
		} as unknown as Parameters<typeof createStudyPost>[0]);
		expect(studyRes.status).toBe(201);
		const { study } = (await studyRes.json()) as { study: { id: string; folderId: string | null } };
		expect(study.folderId).toBe(folder.id);

		// Delete folder -> study remains intact as Unfiled (folderId = null)
		const delRes = await deleteFolderDel({
			request: new Request('http://localhost/api/study-folders', {
				method: 'DELETE',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ id: folder.id })
			}),
			locals: { user: student, sessionId: 's1', guest: null },
			platform
		} as unknown as Parameters<typeof deleteFolderDel>[0]);
		expect(delRes.status).toBe(200);

		expect(await listUserFolders(db, student.id)).toHaveLength(0);
		const list = await listUserStudies(db, student.id);
		expect(list).toHaveLength(1);
		expect(list[0].folderId).toBeNull();
	});

	it('saves multi-chapter studies via PUT and enforces strict user ownership isolation', async () => {
		const { platform } = createTestEnv();
		const db = platform.env.DB;
		const admin = (await authenticateUser(db, 'admin_jude', 'blunderville-dev-123'))!;
		const userA = (await authenticateUser(db, 'student_alex', 'blunderville-dev-123'))!;
		const userB = await createCoachAccount(db, admin, {
			username: 'user_b_test',
			displayName: 'User B',
			password: 'password-1234'
		});

		const createRes = await createStudyPost({
			request: new Request('http://localhost/api/studies', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ title: 'Multi-Chapter Study' })
			}),
			locals: { user: userA, sessionId: 'sA', guest: null },
			platform
		} as unknown as Parameters<typeof createStudyPost>[0]);
		const { study } = (await createRes.json()) as {
			study: { id: string; chapters: Array<{ id: string; title: string; startingFen: string }> };
		};

		let tree1 = importPgn('1. d4 d5 *');
		const d4Id = tree1.nodes[tree1.rootId].childrenIds[0];
		tree1 = setNodeGlyph(tree1, d4Id, '!');
		tree1 = setNodeComment(tree1, d4Id, 'Queen pawn opening');
		tree1 = setNodeAnnotations(tree1, d4Id, {
			...EMPTY_ANNOTATIONS,
			arrows: [{ from: 'c2', to: 'c4', color: 'green' }]
		});

		let tree2 = playMoveOnTree(stepToEnd(importPgn('1. e4 *')), 'e7', 'e5')!.tree;

		const putRes = await updateStudyPut({
			params: { id: study.id },
			request: new Request(`http://localhost/api/studies/${study.id}`, {
				method: 'PUT',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					title: 'Updated Multi-Chapter',
					description: 'Saved from analysis',
					folderId: null,
					chapters: [
						{ id: 'ch_1', sortOrder: 0, title: 'QGD', startingFen: STARTING_FEN, moveTree: tree1 },
						{ id: 'ch_2', sortOrder: 1, title: 'Open Game', startingFen: STARTING_FEN, moveTree: tree2 }
					]
				})
			}),
			locals: { user: userA, sessionId: 'sA', guest: null },
			platform
		} as unknown as Parameters<typeof updateStudyPut>[0]);
		expect(putRes.status).toBe(200);

		const loaded = await getSavedStudyForUser(db, userA.id, study.id);
		expect(loaded?.chapters).toHaveLength(2);
		expect(loaded?.chapters[0].moveTree.nodes[d4Id].comment).toBe('Queen pawn opening');
		expect(loaded?.chapters[0].moveTree.nodes[d4Id].annotations?.arrows).toHaveLength(1);

		// User B cannot GET, PUT, or DELETE User A's study
		await expect(
			getStudyGet({
				params: { id: study.id },
				locals: { user: userB, sessionId: 'sB', guest: null },
				platform
			} as unknown as Parameters<typeof getStudyGet>[0])
		).rejects.toMatchObject({ status: 404 });

		const forbiddenPut = await updateStudyPut({
			params: { id: study.id },
			request: new Request(`http://localhost/api/studies/${study.id}`, {
				method: 'PUT',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ title: 'Hijack', description: '', folderId: null, chapters: [] })
			}),
			locals: { user: userB, sessionId: 'sB', guest: null },
			platform
		} as unknown as Parameters<typeof updateStudyPut>[0]);
		expect(forbiddenPut.status).toBe(404);

		const forbiddenDel = await deleteStudyDel({
			params: { id: study.id },
			locals: { user: userB, sessionId: 'sB', guest: null },
			platform
		} as unknown as Parameters<typeof deleteStudyDel>[0]);
		expect(forbiddenDel.status).toBe(404);
	});

	it('loads a classroom cloned via cloneClassroomToStudy losslessly in /analysis study service', async () => {
		const { platform, sqlite } = createTestEnv();
		const db = platform.env.DB;
		const student = (await authenticateUser(db, 'student_alex', 'blunderville-dev-123'))!;

		const tree = importPgn('1. e4 c5 2. Nf3 d6 *');
		const ser = serializeChapterState(tree);
		sqlite
			.prepare(`UPDATE classroom_chapters SET starting_fen = ?, move_tree_json = ? WHERE id = 'chap_najdorf_1'`)
			.run(ser.startingFen, ser.moveTreeJson);
		sqlite.prepare(`UPDATE classrooms SET status = 'ended' WHERE id = 'cls_sicilian_basics'`).run();

		const classroom = sqlite
			.prepare(`SELECT * FROM classrooms WHERE id = 'cls_sicilian_basics'`)
			.get() as unknown as ClassroomRow;

		const { studyId } = await cloneClassroomToStudy(db, classroom, student.id, 'student');
		const loaded = await getSavedStudyForUser(db, student.id, studyId);

		expect(loaded).not.toBeNull();
		expect(loaded?.sourceClassroomId).toBe('cls_sicilian_basics');
		expect(loaded?.chapters).toHaveLength(2);
		expect(Object.values(loaded!.chapters[0].moveTree.nodes).some((n) => n.san === 'Nf3')).toBe(
			true
		);
	});

	it('supports many-to-many collections, PGN duplication, and auto-saved Recent pruning', async () => {
		const { platform } = createTestEnv();
		const db = platform.env.DB;
		const student = (await authenticateUser(db, 'student_alex', 'blunderville-dev-123'))!;

		const colA = await createUserFolder(db, student.id, 'Opera Games');
		const colB = await createUserFolder(db, student.id, 'Shown to Adi');

		const recent = await upsertRecentStudy(db, student.id, {
			title: 'Morphy Opera',
			chapters: []
		});
		expect(recent.isRecent).toBe(true);

		const assigned = await setStudyCollections(db, student.id, recent.id, [colA.id, colB.id]);
		expect(assigned).toEqual([colA.id, colB.id]);

		const dup = await duplicateUserStudy(db, student.id, recent.id);
		expect(dup.title).toBe('Morphy Opera (Copy)');
		expect(dup.collectionIds).toEqual([colA.id, colB.id]);

		const r2 = await upsertRecentStudy(db, student.id, { title: 'Temp Scratch', chapters: [] });
		expect(r2.isRecent).toBe(true);
		await clearRecentStudies(db, student.id);

		const finalList = await listUserStudies(db, student.id);
		expect(finalList.some((s) => s.id === recent.id)).toBe(true);
		expect(finalList.some((s) => s.id === dup.id)).toBe(true);
		expect(finalList.some((s) => s.id === r2.id)).toBe(false);
	});

	it('populates previewFen, eco, and players on SavedStudySummary', async () => {
		const { platform } = createTestEnv();
		const db = platform.env.DB;
		const student = (await authenticateUser(db, 'student_alex', 'blunderville-dev-123'))!;

		const tree = importPgn('[Event "Opera"]\n[White "Morphy"]\n[Black "Duke"]\n[ECO "C41"]\n\n1. e4 e5 2. Nf3 *');
		const created = await createStudyPost({
			request: new Request('http://localhost/api/studies', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					title: 'Opera Preview Test',
					chapters: [
						{
							id: 'ch_1',
							sortOrder: 0,
							title: 'Opera',
							startingFen: tree.nodes[tree.rootId].fen,
							moveTree: tree,
							coachNotes: ''
						}
					]
				})
			}),
			locals: { user: student, sessionId: 's1', guest: null },
			platform
		} as unknown as Parameters<typeof createStudyPost>[0]);
		expect(created.status).toBe(201);

		const list = await listUserStudies(db, student.id);
		const found = list.find((s) => s.title === 'Opera Preview Test');
		expect(found).toBeDefined();
		expect(found?.eco).toBe('C41');
		expect(found?.players).toBe('Morphy vs Duke');
		expect(found?.previewFen).toContain('5N2');
	});
});
