// @vitest-environment node
import { readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import {
	buildPresenceList,
	handleClientMessage,
	HEADER_ACTOR_ID,
	HEADER_ROLE_IN_ROOM,
	parseTrustedHeaders,
	type HibernatingSocket
} from './presence';
import { authenticateUser } from '$lib/server/auth/provisioning';
import { canAccessClassroom } from '$lib/server/rooms/access';
import type { RoomActor } from '$lib/types/auth';
import type { ClassroomRow } from '$lib/types/db';
import { handle as serverHandle } from '../../../hooks.server';
import { GET as liveGet } from '../../../routes/api/live/[code]/+server';

const MIGRATION_0001 = readFileSync('migrations/0001_initial_schema.sql', 'utf8');
const MIGRATION_0002 = readFileSync('migrations/0002_collections_and_homework_v2.sql', 'utf8');
const MIGRATION_0003 = readFileSync('migrations/0003_profile_consent_and_elo.sql', 'utf8');
const MIGRATION_0004 = readFileSync('migrations/0004_guardian_and_recovery.sql', 'utf8');
const MIGRATION_0005 = readFileSync('migrations/0005_homework_completion.sql', 'utf8');
const MIGRATION_0006 = readFileSync('migrations/0006_chesstempo_profile.sql', 'utf8');
const MIGRATION_0007 = readFileSync('migrations/0007_collections_many_to_many.sql', 'utf8');
const MIGRATION_0008 = readFileSync('migrations/0008_streaks_and_daily_puzzle.sql', 'utf8');
const SEED_SQL = readFileSync('scripts/seed-local.sql', 'utf8');

function createTestEnv(): { db: D1Database; sqlite: DatabaseSync } {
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

	return { db, sqlite };
}

function createMockSocket(): HibernatingSocket & { sent: string[] } {
	let attachment: unknown = null;
	const sent: string[] = [];
	return {
		sent,
		send(data: string) {
			sent.push(data);
		},
		close() {},
		serializeAttachment(value: unknown) {
			attachment = value;
		},
		deserializeAttachment() {
			return attachment;
		}
	};
}

describe('ClassroomSessionDO presence, /api/live/[code] & room access', () => {
	it('enforces public vs invite_only room access rules', async () => {
		const { db, sqlite } = createTestEnv();
		const coach = (await authenticateUser(db, 'coach_jude', 'blunderville-dev-123'))!;
		const student = (await authenticateUser(db, 'student_alex', 'blunderville-dev-123'))!;

		const guestActor: RoomActor = {
			kind: 'guest',
			id: 'guest_123',
			displayName: 'Guest Bishop 12',
			isCoach: false,
			isAdmin: false
		};
		const coachActor: RoomActor = {
			kind: 'user',
			id: coach.id,
			displayName: coach.displayName,
			isCoach: true,
			isAdmin: false
		};
		const studentActor: RoomActor = {
			kind: 'user',
			id: student.id,
			displayName: student.displayName,
			isCoach: false,
			isAdmin: false
		};
		const outsiderActor: RoomActor = {
			kind: 'user',
			id: 'user_outsider',
			displayName: 'Outsider',
			isCoach: false,
			isAdmin: false
		};

		const room = sqlite
			.prepare('SELECT * FROM classrooms WHERE id = ?')
			.get('cls_sicilian_basics') as unknown as ClassroomRow;

		// Public allows everyone
		expect(await canAccessClassroom(db, room, guestActor)).toBe(true);

		// Invite-only blocks guests and uninvited outsiders, allows owner and linked student
		const inviteOnlyRoom: ClassroomRow = { ...room, visibility: 'invite_only' };
		expect(await canAccessClassroom(db, inviteOnlyRoom, guestActor)).toBe(false);
		expect(await canAccessClassroom(db, inviteOnlyRoom, outsiderActor)).toBe(false);
		expect(await canAccessClassroom(db, inviteOnlyRoom, coachActor)).toBe(true);
		expect(await canAccessClassroom(db, inviteOnlyRoom, studentActor)).toBe(true);
	});

	it('validates /api/live/[code] upgrade, strips spoofed headers, and injects trusted actor headers', async () => {
		const { db } = createTestEnv();
		let capturedRequest: Request | null = null;

		const fakeDoNamespace = {
			idFromName(name: string) {
				return name as unknown as DurableObjectId;
			},
			get() {
				return {
					async fetch(req: Request) {
						capturedRequest = req;
						return new Response('ok', { status: 200 });
					}
				} as unknown as DurableObjectStub;
			}
		} as unknown as DurableObjectNamespace;

		const platform = {
			env: {
				DB: db,
				CLASSROOM_DO: fakeDoNamespace,
				ASSETS: {} as Fetcher
			},
			ctx: {} as ExecutionContext,
			caches: {} as CacheStorage
		};

		// 426 without Upgrade: websocket
		const noUpgrade = await liveGet({
			params: { code: 'CASTLE' },
			request: new Request('http://localhost/api/live/CASTLE'),
			url: new URL('http://localhost/api/live/CASTLE'),
			locals: { user: null, sessionId: null, guest: null },
			platform
		} as unknown as Parameters<typeof liveGet>[0]);
		expect(noUpgrade.status).toBe(426);

		// 401 without actor
		await expect(
			liveGet({
				params: { code: 'CASTLE' },
				request: new Request('http://localhost/api/live/CASTLE', {
					headers: { Upgrade: 'websocket' }
				}),
				url: new URL('http://localhost/api/live/CASTLE'),
				locals: { user: null, sessionId: null, guest: null },
				platform
			} as unknown as Parameters<typeof liveGet>[0])
		).rejects.toMatchObject({ status: 401 });

		// Spoofed x-bv-role-in-room: coach from a guest is stripped and overwritten with 'guest'
		const guest = { guestId: 'guest_abc', displayName: 'Guest Rook 42', createdAt: Date.now() };
		const res = await liveGet({
			params: { code: 'castle' },
			request: new Request('http://localhost/api/live/castle', {
				headers: {
					Upgrade: 'websocket',
					[HEADER_ROLE_IN_ROOM]: 'coach',
					[HEADER_ACTOR_ID]: 'spoofed_admin'
				}
			}),
			url: new URL('http://localhost/api/live/castle'),
			locals: { user: null, sessionId: null, guest },
			platform
		} as unknown as Parameters<typeof liveGet>[0]);

		expect(res.status).toBe(200);
		expect(capturedRequest).not.toBeNull();
		const parsed = parseTrustedHeaders(capturedRequest!.headers);
		expect(parsed).toMatchObject({
			classroomId: 'cls_sicilian_basics',
			joinCode: 'CASTLE',
			actorId: 'guest_abc',
			kind: 'guest',
			roleInRoom: 'guest',
			displayName: 'Guest Rook 42'
		});
	});

	it('deduplicates multi-tab presence and handles ping/pong and guest rename', () => {
		const tab1 = createMockSocket();
		const tab2 = createMockSocket();
		const coachTab = createMockSocket();

		tab1.serializeAttachment({
			classroomId: 'cls_1',
			joinCode: 'CASTLE',
			actorId: 'guest_1',
			kind: 'guest',
			roleInRoom: 'guest',
			displayName: 'Guest Pawn 11',
			connectedAt: 100
		});
		tab2.serializeAttachment({
			classroomId: 'cls_1',
			joinCode: 'CASTLE',
			actorId: 'guest_1',
			kind: 'guest',
			roleInRoom: 'guest',
			displayName: 'Guest Pawn 11',
			connectedAt: 200
		});
		coachTab.serializeAttachment({
			classroomId: 'cls_1',
			joinCode: 'CASTLE',
			actorId: 'user_coach_jude',
			kind: 'user',
			roleInRoom: 'coach',
			displayName: 'Coach Jude',
			connectedAt: 300
		});

		const all = [tab1, tab2, coachTab];
		const list = buildPresenceList(all);
		expect(list).toHaveLength(2);
		expect(list[0].roleInRoom).toBe('coach');
		expect(list[1].actorId).toBe('guest_1');

		// Closing 1 of 2 guest tabs keeps guest present
		expect(buildPresenceList(all, tab1)).toHaveLength(2);
		// Closing remaining guest tab removes guest
		expect(buildPresenceList([tab2, coachTab], tab2)).toHaveLength(1);

		// Ping -> pong
		handleClientMessage(tab1, JSON.stringify({ type: 'ping', clientTs: 1234 }), all, 1250);
		expect(JSON.parse(tab1.sent[0])).toEqual({ type: 'pong', clientTs: 1234, serverTs: 1250 });

		// Guest rename updates all guest tabs and broadcasts presence_sync
		handleClientMessage(
			tab1,
			JSON.stringify({ type: 'update_guest_name', displayName: 'GM Guest' }),
			all
		);
		expect(buildPresenceList(all).find((p) => p.actorId === 'guest_1')?.displayName).toBe(
			'GM Guest'
		);

		// Coach cannot use update_guest_name
		handleClientMessage(
			coachTab,
			JSON.stringify({ type: 'update_guest_name', displayName: 'Nope' }),
			all
		);
		expect(JSON.parse(coachTab.sent.at(-1)!)).toMatchObject({ type: 'error', code: 'FORBIDDEN' });
	});

	it('preserves WebSocket upgrade responses in hooks.server.ts and returns 501 on ?probe=1 when DO unavailable', async () => {
		const { db } = createTestEnv();

		// Probe returns 501 when CLASSROOM_DO is missing
		const probeRes = await liveGet({
			params: { code: 'CASTLE' },
			request: new Request('http://localhost/api/live/CASTLE?probe=1'),
			url: new URL('http://localhost/api/live/CASTLE?probe=1'),
			locals: { user: null, sessionId: null, guest: null },
			platform: {
				env: { DB: db, ASSETS: {} as Fetcher } as unknown as App.Platform['env'],
				ctx: {} as ExecutionContext,
				caches: {} as CacheStorage
			}
		} as unknown as Parameters<typeof liveGet>[0]);
		expect(probeRes.status).toBe(501);

		// hooks.server.ts must return WebSocket upgrade responses untouched (no Cache-Control, no Response clone)
		const originalResponse = new Response('upgrade-placeholder', { status: 200 });
		const fakeEvent = {
			request: new Request('http://localhost/api/live/CASTLE', {
				headers: { Upgrade: 'websocket' }
			}),
			url: new URL('http://localhost/api/live/CASTLE'),
			cookies: {
				get: (name: string) => (name === 'bv_guest' ? 'fake-cookie' : undefined),
				set: () => {},
				delete: () => {},
				getAll: () => [],
				serialize: () => ''
			},
			locals: { user: null, sessionId: null, guest: null },
			platform: { env: { DB: db } }
		} as unknown as Parameters<typeof serverHandle>[0]['event'];

		const returned = await serverHandle({
			event: fakeEvent,
			resolve: async () => originalResponse
		});
		expect(returned).toBe(originalResponse);
		expect(returned.headers.get('Cache-Control')).toBeNull();
	});
});
