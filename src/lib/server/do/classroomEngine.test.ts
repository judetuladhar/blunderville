// @vitest-environment node
import { readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { serializeChapterState } from '$lib/chess/chapter';
import { importPgn } from '$lib/chess/pgn';
import { authenticateUser } from '$lib/server/auth/provisioning';
import type { LiveParticipant } from '$lib/types/live';
import { POST as evalPost } from '../../../routes/api/chess/eval/+server';
import { GET as mastersGet } from '../../../routes/api/chess/masters/+server';
import { POST as clonePost } from '../../../routes/api/rooms/[code]/clone/+server';
import { GET as notesGet, PUT as notesPut } from '../../../routes/api/rooms/[code]/notes/+server';
import { applyClientIntent, projectStateForActor } from './classroomState';
import {
	checkpointRoomStateToD1,
	loadOrHydrateRoomState,
	type StorageAdapter
} from './persistence';

const MIGRATION_0001 = readFileSync('migrations/0001_initial_schema.sql', 'utf8');
const MIGRATION_0002 = readFileSync('migrations/0002_collections_and_homework_v2.sql', 'utf8');
const MIGRATION_0003 = readFileSync('migrations/0003_profile_consent_and_elo.sql', 'utf8');
const MIGRATION_0004 = readFileSync('migrations/0004_guardian_and_recovery.sql', 'utf8');
const MIGRATION_0005 = readFileSync('migrations/0005_homework_completion.sql', 'utf8');
const MIGRATION_0006 = readFileSync('migrations/0006_chesstempo_profile.sql', 'utf8');
const MIGRATION_0007 = readFileSync('migrations/0007_collections_many_to_many.sql', 'utf8');
const MIGRATION_0008 = readFileSync('migrations/0008_streaks_and_daily_puzzle.sql', 'utf8');
const SEED_SQL = readFileSync('scripts/seed-local.sql', 'utf8');

function createTestEnv(): { platform: App.Platform; sqlite: DatabaseSync; storage: StorageAdapter } {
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

	const kv = new Map<string, unknown>();
	const storage: StorageAdapter = {
		async get<T>(key: string) {
			return kv.get(key) as T | undefined;
		},
		async put<T>(key: string, value: T) {
			kv.set(key, structuredClone(value));
		}
	};

	const platform = {
		env: {
			DB: db,
			CLASSROOM_DO: {} as DurableObjectNamespace,
			ASSETS: {} as Fetcher
		},
		ctx: {} as ExecutionContext,
		caches: {} as CacheStorage
	};

	return { platform, sqlite, storage };
}

describe('Milestone 2.4a: Live Classroom DO Engine, Visibility Masks & Room APIs', () => {
	it('enforces freeze/overrides and strips unplayed moves & coachNotes in raw serialized JSON', async () => {
		const { platform, sqlite, storage } = createTestEnv();
		const db = platform.env.DB;

		// Seed chapter 1 with a full PGN and active_node_id left at the END of the line (as in Prep Studio)
		const preparedTree = importPgn('1. e4 e5 2. Nf3 Nc6 *');
		const endNodeId = Object.values(preparedTree.nodes).find((n) => n.san === 'Nc6')!.id;
		const serialized = serializeChapterState({ ...preparedTree, activeNodeId: endNodeId });
		sqlite
			.prepare(
				`UPDATE classroom_chapters
				 SET starting_fen = ?, move_tree_json = ?, active_node_id = ?, coach_notes = 'Secret Coach Tip'
				 WHERE id = 'chap_najdorf_1'`
			)
			.run(serialized.startingFen, serialized.moveTreeJson, serialized.activeNodeId);

		let state = (await loadOrHydrateRoomState(db, storage, 'cls_sicilian_basics'))!;
		// Safeguard: prepared chapter starts at root so future moves are unspoiled on room entry
		expect(state.chapters[0].coachCursorNodeId).toBe('root');

		const coach: LiveParticipant = {
			actorId: 'usr_coach_jude',
			kind: 'user',
			roleInRoom: 'coach',
			displayName: 'Coach Jude',
			connectedAt: 100
		};
		const studentA: LiveParticipant = {
			actorId: 'usr_student_a',
			kind: 'user',
			roleInRoom: 'student',
			displayName: 'Student A',
			connectedAt: 200
		};
		const studentB: LiveParticipant = {
			actorId: 'usr_student_b',
			kind: 'user',
			roleInRoom: 'student',
			displayName: 'Student B',
			connectedAt: 300
		};
		const studentC: LiveParticipant = {
			actorId: 'usr_student_c',
			kind: 'user',
			roleInRoom: 'student',
			displayName: 'Student C',
			connectedAt: 400
		};

		// Coach steps forward 1 move to 1. e4
		const e4NodeId = state.chapters[0].moveTree.nodes['root'].childrenIds[0];
		state = applyClientIntent(state, coach, {
			type: 'navigate_node',
			chapterId: 'chap_najdorf_1',
			nodeId: e4NodeId
		}).state;

		// Coach sets per-student overrides: A -> full, B -> played_only (frozen), C -> hidden
		state = applyClientIntent(state, coach, {
			type: 'set_student_override',
			targetActorId: studentA.actorId,
			override: { moveVisibility: 'full', canMove: true }
		}).state;
		state = applyClientIntent(state, coach, {
			type: 'set_student_override',
			targetActorId: studentB.actorId,
			override: { moveVisibility: 'played_only', frozen: true }
		}).state;
		state = applyClientIntent(state, coach, {
			type: 'set_student_override',
			targetActorId: studentC.actorId,
			override: { moveVisibility: 'hidden' }
		}).state;

		// Frozen Student B is blocked from moving, annotating, and chatting
		const frozenMove = applyClientIntent(state, studentB, {
			type: 'play_move',
			chapterId: 'chap_najdorf_1',
			from: 'e7',
			to: 'e5'
		});
		expect(frozenMove.error?.code).toBe('FORBIDDEN');

		const frozenChat = applyClientIntent(state, studentB, {
			type: 'send_chat',
			text: 'Hello?'
		});
		expect(frozenChat.error?.code).toBe('FROZEN');

		// Network-tab proof on raw serialized JSON per student
		const rawCoach = JSON.stringify(projectStateForActor(state, coach.actorId, 'coach'));
		const rawA = JSON.stringify(projectStateForActor(state, studentA.actorId, 'student'));
		const rawB = JSON.stringify(projectStateForActor(state, studentB.actorId, 'student'));
		const rawC = JSON.stringify(projectStateForActor(state, studentC.actorId, 'student'));

		expect(rawCoach).toContain('Secret Coach Tip');
		expect(rawCoach).toContain('Nc6');

		expect(rawA).not.toContain('Secret Coach Tip');
		expect(rawA).toContain('Nc6');

		expect(rawB).not.toContain('Secret Coach Tip');
		expect(rawB).toContain('"e4"');
		expect(rawB).not.toContain('"e5"');
		expect(rawB).not.toContain('"Nf3"');
		expect(rawB).not.toContain('"Nc6"');

		expect(rawC).not.toContain('Secret Coach Tip');
		expect(rawC).not.toContain('"e4"');
		expect(rawC).not.toContain('"e5"');
		expect(rawC).not.toContain('"Nc6"');

		// Ending the session over WebSocket unlocks full read-only archive for students without coachNotes
		const endedState = applyClientIntent(state, coach, { type: 'end_session' }).state;
		const endedB = projectStateForActor(endedState, studentB.actorId, 'student');
		expect(endedB.effectivePermissions.canMove).toBe(false);
		expect(endedB.effectivePermissions.canAnnotate).toBe(false);
		expect(endedB.effectivePermissions.canChat).toBe(false);
		expect(endedB.effectivePermissions.moveVisibility).toBe('full');
		const rawEndedB = JSON.stringify(endedB);
		expect(rawEndedB).toContain('"Nc6"');
		expect(rawEndedB).not.toContain('Secret Coach Tip');
	});

	it('survives storage reload, checkpoints to D1 on end_session, and syncs newer Prep Studio edits', async () => {
		const { platform, sqlite, storage } = createTestEnv();
		const db = platform.env.DB;
		const coach: LiveParticipant = {
			actorId: 'usr_coach_jude',
			kind: 'user',
			roleInRoom: 'coach',
			displayName: 'Coach Jude',
			connectedAt: 100
		};

		let state = (await loadOrHydrateRoomState(db, storage, 'cls_sicilian_basics'))!;
		// chap_najdorf_1 starts with Black to move (6...e6)
		const moved = applyClientIntent(state, coach, {
			type: 'play_move',
			chapterId: 'chap_najdorf_1',
			from: 'e7',
			to: 'e6'
		});
		expect(moved.error).toBeUndefined();
		state = moved.state;
		await storage.put('room_state_v1', state);

		// Simulate DO wake while dirty: storage state wins and retains 6...e6
		const reloaded = (await loadOrHydrateRoomState(db, storage, 'cls_sicilian_basics'))!;
		expect(Object.values(reloaded.chapters[0].moveTree.nodes).some((n) => n.san === 'e6')).toBe(
			true
		);

		// End session and checkpoint to D1
		const ended = applyClientIntent(reloaded, coach, { type: 'end_session' });
		expect(ended.persistToD1Now).toBe(true);
		await checkpointRoomStateToD1(db, storage, ended.state);

		const d1Row = sqlite
			.prepare(`SELECT status FROM classrooms WHERE id = 'cls_sicilian_basics'`)
			.get() as { status: string };
		expect(d1Row.status).toBe('ended');

		// Simulate Prep Studio editing the classroom in D1 after session ended
		const futureIso = '2099-01-01T00:00:00.000Z';
		sqlite
			.prepare(`UPDATE classrooms SET title = 'Updated in Prep Studio', updated_at = ? WHERE id = 'cls_sicilian_basics'`)
			.run(futureIso);

		const refreshed = (await loadOrHydrateRoomState(db, storage, 'cls_sicilian_basics'))!;
		expect(refreshed.title).toBe('Updated in Prep Studio');
	});

	it('validates eval/masters FENs and enforces live-room tool locks', async () => {
		const { platform } = createTestEnv();
		const db = platform.env.DB;
		const student = (await authenticateUser(db, 'student_alex', 'blunderville-dev-123'))!;

		// Kingless free-edit FEN returns graceful illegal_fen
		const badEvalRes = await evalPost({
			request: new Request('http://localhost/api/chess/eval', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ fen: '8/8/8/8/8/8/4P3/8 w - - 0 1' })
			}),
			locals: { user: student, sessionId: 's1', guest: null },
			platform
		} as unknown as Parameters<typeof evalPost>[0]);
		expect(badEvalRes.status).toBe(200);
		expect(((await badEvalRes.json()) as { status: string }).status).toBe('illegal_fen');

		const badMastersRes = await mastersGet({
			url: new URL('http://localhost/api/chess/masters?fen=8/8/8/8/8/8/4P3/8%20w%20-%20-%200%201'),
			locals: { user: student, sessionId: 's1', guest: null },
			platform
		} as unknown as Parameters<typeof mastersGet>[0]);
		expect(badMastersRes.status).toBe(200);
		expect(((await badMastersRes.json()) as { status: string }).status).toBe('illegal_fen');

		// Seed classroom has allowEngineEval = false by default -> 403 for student
		const lockedEvalRes = await evalPost({
			request: new Request('http://localhost/api/chess/eval', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
					classroomCode: 'CASTLE'
				})
			}),
			locals: { user: student, sessionId: 's1', guest: null },
			platform
		} as unknown as Parameters<typeof evalPost>[0]);
		expect(lockedEvalRes.status).toBe(403);
	});

	it('persists lesson_notes and clones classroom to saved_studies respecting live vs ended masks', async () => {
		const { platform, sqlite } = createTestEnv();
		const db = platform.env.DB;
		const student = (await authenticateUser(db, 'student_alex', 'blunderville-dev-123'))!;

		// Save and load lesson notes
		const putRes = await notesPut({
			params: { code: 'CASTLE' },
			request: new Request('http://localhost/api/rooms/CASTLE/notes', {
				method: 'PUT',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ contentMd: 'Watch the c6 knight outpost!' })
			}),
			locals: { user: student, sessionId: 's1', guest: null },
			platform
		} as unknown as Parameters<typeof notesPut>[0]);
		expect(putRes.status).toBe(200);

		const getRes = await notesGet({
			params: { code: 'CASTLE' },
			locals: { user: student, sessionId: 's1', guest: null },
			platform
		} as unknown as Parameters<typeof notesGet>[0]);
		expect(((await getRes.json()) as { contentMd: string }).contentMd).toBe(
			'Watch the c6 knight outpost!'
		);

		// Add a prepared move to chap_najdorf_1 while status='live' and studentMoveVisibility='played_only'
		const pgnTree = importPgn('1. e4 c5 2. Nf3 *');
		const ser = serializeChapterState(pgnTree);
		sqlite
			.prepare(
				`UPDATE classroom_chapters SET starting_fen = ?, move_tree_json = ?, coach_notes = 'Hidden Coach Note' WHERE id = 'chap_najdorf_1'`
			)
			.run(ser.startingFen, ser.moveTreeJson);
		sqlite
			.prepare(`UPDATE classrooms SET status = 'live' WHERE id = 'cls_sicilian_basics'`)
			.run();

		// Clone while live -> unplayed moves and coachNotes are masked out
		const liveCloneRes = await clonePost({
			params: { code: 'CASTLE' },
			locals: { user: student, sessionId: 's1', guest: null },
			platform
		} as unknown as Parameters<typeof clonePost>[0]);
		expect(liveCloneRes.status).toBe(201);
		const { studyId: liveStudyId } = (await liveCloneRes.json()) as { studyId: string };
		const liveStudyRow = sqlite
			.prepare(`SELECT chapters_json FROM saved_studies WHERE id = ?`)
			.get(liveStudyId) as { chapters_json: string };
		expect(liveStudyRow.chapters_json).not.toContain('Hidden Coach Note');
		expect(liveStudyRow.chapters_json).not.toContain('Nf3');

		// End classroom -> clone gets full final moves, still without coachNotes
		sqlite
			.prepare(`UPDATE classrooms SET status = 'ended' WHERE id = 'cls_sicilian_basics'`)
			.run();
		const endedCloneRes = await clonePost({
			params: { code: 'CASTLE' },
			locals: { user: student, sessionId: 's1', guest: null },
			platform
		} as unknown as Parameters<typeof clonePost>[0]);
		expect(endedCloneRes.status).toBe(201);
		const { studyId: endedStudyId } = (await endedCloneRes.json()) as { studyId: string };
		const endedStudyRow = sqlite
			.prepare(`SELECT chapters_json FROM saved_studies WHERE id = ?`)
			.get(endedStudyId) as { chapters_json: string };
		expect(endedStudyRow.chapters_json).toContain('Nf3');
		expect(endedStudyRow.chapters_json).not.toContain('Hidden Coach Note');
	});

	it('supports sync_and_freeze, student free-edit, coach rename, and chat mute/delete moderation', async () => {
		const { platform, storage } = createTestEnv();
		const db = platform.env.DB;
		let state = (await loadOrHydrateRoomState(db, storage, 'cls_sicilian_basics'))!;

		const coach: LiveParticipant = {
			actorId: 'usr_coach_jude',
			kind: 'user',
			roleInRoom: 'coach',
			displayName: 'Coach Jude',
			connectedAt: 100
		};
		const student: LiveParticipant = {
			actorId: 'usr_student_alex',
			kind: 'user',
			roleInRoom: 'student',
			displayName: 'Alex',
			connectedAt: 200
		};

		// Student cannot free-edit until allowStudentFreeEdit is enabled
		const blockedFree = applyClientIntent(state, student, {
			type: 'free_edit_fen',
			chapterId: 'chap_najdorf_1',
			fen: '4k3/8/8/8/8/8/8/4K3 w - - 0 1'
		});
		expect(blockedFree.error?.code).toBe('FORBIDDEN');

		state = applyClientIntent(state, coach, {
			type: 'update_room_settings',
			settings: { allowStudentFreeEdit: true }
		}).state;
		const allowedFree = applyClientIntent(state, student, {
			type: 'free_edit_fen',
			chapterId: 'chap_najdorf_1',
			fen: '4k3/8/8/8/8/8/8/4K3 w - - 0 1'
		});
		expect(allowedFree.error).toBeUndefined();
		state = allowedFree.state;

		// Coach rename participant updates override & blocks non-coach
		expect(
			applyClientIntent(state, student, {
				type: 'coach_rename_participant',
				targetActorId: student.actorId,
				displayName: 'Hack'
			}).error?.code
		).toBe('FORBIDDEN');
		state = applyClientIntent(state, coach, {
			type: 'coach_rename_participant',
			targetActorId: student.actorId,
			displayName: 'GM Alex'
		}).state;
		expect(state.participantNameOverrides?.[student.actorId]).toBe('GM Alex');

		// Chat send, delete, and global mute
		const chatRes = applyClientIntent(state, student, { type: 'send_chat', text: 'Check e5!' });
		expect(chatRes.chatMessage?.displayName).toBe('GM Alex');
		state = chatRes.state;
		expect(state.chat).toHaveLength(1);

		state = applyClientIntent(state, coach, {
			type: 'delete_chat_message',
			messageId: chatRes.chatMessage!.id
		}).state;
		expect(state.chat).toHaveLength(0);

		state = applyClientIntent(state, coach, {
			type: 'update_room_settings',
			settings: { chatMuted: true }
		}).state;
		expect(applyClientIntent(state, student, { type: 'send_chat', text: 'Muted' }).error?.code).toBe(
			'CHAT_MUTED'
		);

		// sync_and_freeze sets globalFreeze + syncPulse, and unfreeze clears it
		const frozen = applyClientIntent(state, coach, { type: 'sync_and_freeze', freeze: true });
		expect(frozen.state.globalFreeze).toBe(true);
		expect(frozen.syncPulse).toBeDefined();

		const unfrozen = applyClientIntent(frozen.state, coach, {
			type: 'sync_and_freeze',
			freeze: false
		});
		expect(unfrozen.state.globalFreeze).toBe(false);
		expect(unfrozen.syncPulse).toBeUndefined();
	});

	it('supports roomLocked immediate D1 flush, kick/unkick participant, and free_edit_fen lastMoveUci', async () => {
		const { platform, storage } = createTestEnv();
		let state = (await loadOrHydrateRoomState(platform.env.DB, storage, 'cls_sicilian_basics'))!;

		const coach: LiveParticipant = {
			actorId: 'usr_coach_jude',
			kind: 'user',
			roleInRoom: 'coach',
			displayName: 'Coach Jude',
			connectedAt: 100
		};
		const student: LiveParticipant = {
			actorId: 'usr_student_maya',
			kind: 'user',
			roleInRoom: 'student',
			displayName: 'Maya',
			connectedAt: 200
		};

		// Lock room sets persistToD1Now: true
		const lockRes = applyClientIntent(state, coach, {
			type: 'update_room_settings',
			settings: { roomLocked: true }
		});
		expect(lockRes.persistToD1Now).toBe(true);
		expect(lockRes.state.settings.roomLocked).toBe(true);
		state = lockRes.state;

		// Non-coach cannot kick
		const studentKick = applyClientIntent(state, student, {
			type: 'kick_participant',
			targetActorId: 'guest_1'
		});
		expect(studentKick.error?.code).toBe('FORBIDDEN');

		// Coach cannot kick self
		const selfKick = applyClientIntent(state, coach, {
			type: 'kick_participant',
			targetActorId: coach.actorId
		});
		expect(selfKick.error?.code).toBe('INVALID_TARGET');

		// Coach kicks student -> projected only to coach
		const kicked = applyClientIntent(state, coach, {
			type: 'kick_participant',
			targetActorId: student.actorId,
			displayName: 'Maya'
		});
		expect(kicked.kickTargetActorId).toBe(student.actorId);
		expect(kicked.state.kickedActors?.[student.actorId]).toBe('Maya');
		expect(projectStateForActor(kicked.state, coach.actorId, 'coach').kickedParticipants).toEqual([
			{ actorId: student.actorId, displayName: 'Maya' }
		]);
		expect(
			projectStateForActor(kicked.state, 'other_student', 'student').kickedParticipants
		).toBeUndefined();

		// Unkick removes from kickedActors
		const unkicked = applyClientIntent(kicked.state, coach, {
			type: 'unkick_participant',
			targetActorId: student.actorId
		});
		expect(unkicked.state.kickedActors?.[student.actorId]).toBeUndefined();

		// free_edit_fen preserves lastMoveUci on root node
		const editRes = applyClientIntent(unkicked.state, coach, {
			type: 'free_edit_fen',
			chapterId: unkicked.state.coachActiveChapterId,
			fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1',
			lastMoveUci: 'e2e4'
		});
		expect(editRes.error).toBeUndefined();
		const editedChapter = editRes.state.chapters.find(
			(c) => c.id === unkicked.state.coachActiveChapterId
		)!;
		expect(editedChapter.moveTree.nodes[editedChapter.moveTree.rootId].uci).toBe('e2e4');
	});
});
