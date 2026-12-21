// @vitest-environment node
import { readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { PUT as savePrepPut } from '../api/prep/[id]/+server';
import { parseChapterMoveTree } from '$lib/chess/chapter';
import { playMoveOnTree, setNodeAnnotations, setNodeComment } from '$lib/chess/moveTree';
import { importPgn } from '$lib/chess/pgn';
import { EMPTY_ANNOTATIONS, STARTING_FEN } from '$lib/chess/types';
import { authenticateUser, createCoachAccount } from '$lib/server/auth/provisioning';
import {
	createPreparedClassroom,
	deletePreparedClassroom,
	listCoachPreparedClassrooms,
	loadPrepClassroomBundle
} from '$lib/server/prep/service';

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

describe('Coach Prep Studio (service, chapter deserialization & PUT /api/prep/[id])', () => {
	it('deserializes seeded {} move_tree_json cleanly into MoveTreeState v1', () => {
		const fen = 'rnbqkb1r/1p2pppp/p2p1n2/6B1/3NP3/2N5/PPP2PPP/R2QKB1R b KQkq - 1 6';
		const tree = parseChapterMoveTree('{}', fen, null);
		expect(tree.version).toBe(1);
		expect(tree.nodes[tree.rootId].fen).toBe(fen);
		expect(tree.activeNodeId).toBe(tree.rootId);
	});

	it('creates, edits, reorders, saves arrows/comments/coach_notes, and deletes classrooms', async () => {
		const { platform } = createTestEnv();
		const db = platform.env.DB;
		const coachA = (await authenticateUser(db, 'coach_jude', 'blunderville-dev-123'))!;

		const { classroomId } = await createPreparedClassroom(db, coachA.id, 'Rook Endgames');
		const list = await listCoachPreparedClassrooms(db, coachA.id);
		expect(list.some((c) => c.id === classroomId && c.chapterCount === 1)).toBe(true);

		const bundle = await loadPrepClassroomBundle(db, classroomId, coachA);
		expect(bundle.chapters).toHaveLength(1);
		expect(bundle.managedStudents).toHaveLength(1);

		// Add moves, arrow, inline comment, and second PGN chapter
		let ch1Tree = playMoveOnTree(bundle.chapters[0].moveTree, 'e2', 'e4')!.tree;
		ch1Tree = setNodeComment(ch1Tree, ch1Tree.activeNodeId, 'Control the center');
		ch1Tree = setNodeAnnotations(ch1Tree, ch1Tree.activeNodeId, {
			...EMPTY_ANNOTATIONS,
			arrows: [{ from: 'f1', to: 'c4', color: 'green' }]
		});

		const ch2Tree = importPgn('1. d4 d5 2. c4 *');
		const ch2 = {
			id: 'chap_custom_2',
			title: 'Chapter 2: Queens Gambit',
			startingFen: STARTING_FEN,
			moveTree: ch2Tree,
			coachNotes: 'Ask why c4 challenges d5.'
		};

		const saveRes = await savePrepPut({
			params: { id: classroomId },
			request: new Request(`http://localhost/api/prep/${classroomId}`, {
				method: 'PUT',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					title: 'Updated Rook & QGD',
					description: 'Two-part lesson',
					activeChapterId: ch2.id,
					chapters: [
						ch2,
						{
							...bundle.chapters[0],
							moveTree: ch1Tree,
							coachNotes: 'Private note 1'
						}
					]
				})
			}),
			locals: { user: coachA, sessionId: 's_a', guest: null },
			platform
		} as unknown as Parameters<typeof savePrepPut>[0]);

		expect(saveRes.status).toBe(200);
		const reloaded = await loadPrepClassroomBundle(db, classroomId, coachA);
		expect(reloaded.classroom.title).toBe('Updated Rook & QGD');
		expect(reloaded.chapters).toHaveLength(2);
		expect(reloaded.chapters[0].id).toBe('chap_custom_2');
		expect(reloaded.chapters[0].coachNotes).toBe('Ask why c4 challenges d5.');
		const savedCh1 = reloaded.chapters[1];
		const activeCh1Node = savedCh1.moveTree.nodes[savedCh1.moveTree.activeNodeId];
		expect(activeCh1Node.comment).toBe('Control the center');
		expect(activeCh1Node.annotations?.arrows).toHaveLength(1);

		await deletePreparedClassroom(db, classroomId, coachA);
	});

	it('enforces coach ownership and rejects invalid payloads', async () => {
		const { platform } = createTestEnv();
		const db = platform.env.DB;
		const admin = (await authenticateUser(db, 'admin_jude', 'blunderville-dev-123'))!;
		const coachB = await createCoachAccount(db, admin, {
			username: 'coach_beta',
			displayName: 'Coach Beta',
			password: 'beta-password-1'
		});
		const student = (await authenticateUser(db, 'student_alex', 'blunderville-dev-123'))!;

		// Coach B cannot load or save Coach Jude's seeded classroom
		await expect(loadPrepClassroomBundle(db, 'cls_sicilian_basics', coachB)).rejects.toMatchObject({
			status: 403
		});

		const forbiddenSave = await savePrepPut({
			params: { id: 'cls_sicilian_basics' },
			request: new Request('http://localhost/api/prep/cls_sicilian_basics', {
				method: 'PUT',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ title: 'Hijack', description: '', activeChapterId: null, chapters: [] })
			}),
			locals: { user: coachB, sessionId: 's_b', guest: null },
			platform
		} as unknown as Parameters<typeof savePrepPut>[0]);
		expect(forbiddenSave.status).toBe(403);

		// Student receives 403 from requireCoach
		await expect(
			savePrepPut({
				params: { id: 'cls_sicilian_basics' },
				request: new Request('http://localhost/api/prep/cls_sicilian_basics', { method: 'PUT' }),
				locals: { user: student, sessionId: 's_st', guest: null },
				platform
			} as unknown as Parameters<typeof savePrepPut>[0])
		).rejects.toMatchObject({ status: 403 });
	});
});
