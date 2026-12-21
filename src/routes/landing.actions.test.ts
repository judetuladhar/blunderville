// @vitest-environment node
import { readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import type { Cookies } from '@sveltejs/kit';
import { describe, expect, it } from 'vitest';
import { actions } from './+page.server';
import { POST as logoutPost } from './logout/+server';
import { load as roomLoad } from './rooms/[code]/+page.server';
import {
	DEV_FALLBACK_AUTH_SECRET,
	GUEST_COOKIE_NAME,
	verifyGuestCookie
} from '$lib/server/auth/guest';
import { SESSION_COOKIE_NAME, createSession } from '$lib/server/auth/sessions';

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
			ASSETS: {} as Fetcher,
			AUTH_SECRET: DEV_FALLBACK_AUTH_SECRET
		},
		ctx: {} as ExecutionContext,
		caches: {} as CacheStorage
	};

	return { platform, sqlite };
}

function createMockCookies(): {
	cookies: Cookies;
	jar: Map<string, string>;
	deleted: string[];
} {
	const jar = new Map<string, string>();
	const deleted: string[] = [];

	const cookies = {
		get(name: string) {
			return jar.get(name);
		},
		set(name: string, value: string) {
			jar.set(name, value);
		},
		delete(name: string) {
			jar.delete(name);
			deleted.push(name);
		},
		getAll() {
			return [];
		},
		serialize() {
			return '';
		}
	} as unknown as Cookies;

	return { cookies, jar, deleted };
}

function makeFormRequest(fields: Record<string, string>): Request {
	const form = new FormData();
	for (const [k, v] of Object.entries(fields)) {
		form.set(k, v);
	}
	return new Request('http://localhost/', { method: 'POST', body: form });
}

describe('Landing actions, logout, and room loader', () => {
	it('logs in valid seeded user, sets bv_session, and rejects invalid credentials', async () => {
		const { platform } = createTestEnv();
		const { cookies, jar } = createMockCookies();

		await expect(
			actions.login({
				request: makeFormRequest({ username: 'coach_jude', password: 'blunderville-dev-123' }),
				platform,
				cookies,
				url: new URL('http://localhost/')
			} as unknown as Parameters<typeof actions.login>[0])
		).rejects.toMatchObject({ status: 303, location: '/dashboard' });

		expect(jar.get(SESSION_COOKIE_NAME)).toBeTruthy();

		const failed = await actions.login({
			request: makeFormRequest({ username: 'coach_jude', password: 'wrong-password' }),
			platform,
			cookies: createMockCookies().cookies,
			url: new URL('http://localhost/')
		} as unknown as Parameters<typeof actions.login>[0]);

		expect(failed).toMatchObject({
			status: 400,
			data: { mode: 'login', error: 'Invalid username or password.' }
		});
	});

	it('joins CASTLE with guest cookie, preserves guestId on rename, and handles bad codes', async () => {
		const { platform } = createTestEnv();
		const { cookies, jar } = createMockCookies();

		await expect(
			actions.joinCode({
				request: makeFormRequest({ code: ' cas-tle ', displayName: '' }),
				platform,
				locals: { user: null, sessionId: null, guest: null },
				cookies,
				url: new URL('http://localhost/')
			} as unknown as Parameters<typeof actions.joinCode>[0])
		).rejects.toMatchObject({ status: 303, location: '/rooms/CASTLE' });

		const firstCookie = jar.get(GUEST_COOKIE_NAME);
		expect(firstCookie).toBeTruthy();
		const firstGuest = await verifyGuestCookie(firstCookie!, DEV_FALLBACK_AUTH_SECRET);
		expect(firstGuest?.displayName).toMatch(/^Guest (Pawn|Knight|Bishop|Rook|Queen) \d{2}$/);

		// Re-joining with a custom name preserves guestId
		await expect(
			actions.joinCode({
				request: makeFormRequest({ code: 'CASTLE', displayName: 'Alex Guest' }),
				platform,
				locals: { user: null, sessionId: null, guest: firstGuest },
				cookies,
				url: new URL('http://localhost/')
			} as unknown as Parameters<typeof actions.joinCode>[0])
		).rejects.toMatchObject({ status: 303, location: '/rooms/CASTLE' });

		const renamedGuest = await verifyGuestCookie(
			jar.get(GUEST_COOKIE_NAME)!,
			DEV_FALLBACK_AUTH_SECRET
		);
		expect(renamedGuest?.guestId).toBe(firstGuest?.guestId);
		expect(renamedGuest?.displayName).toBe('Alex Guest');

		const invalidFormat = await actions.joinCode({
			request: makeFormRequest({ code: 'BAD0', displayName: '' }),
			platform,
			locals: { user: null, sessionId: null, guest: null },
			cookies: createMockCookies().cookies,
			url: new URL('http://localhost/')
		} as unknown as Parameters<typeof actions.joinCode>[0]);
		expect(invalidFormat).toMatchObject({ status: 400 });

		const notFound = await actions.joinCode({
			request: makeFormRequest({ code: 'KN2345', displayName: '' }),
			platform,
			locals: { user: null, sessionId: null, guest: null },
			cookies: createMockCookies().cookies,
			url: new URL('http://localhost/')
		} as unknown as Parameters<typeof actions.joinCode>[0]);
		expect(notFound).toMatchObject({ status: 404 });
	});

	it('revokes session and clears bv_session on POST /logout', async () => {
		const { platform, sqlite } = createTestEnv();
		const { cookies, deleted } = createMockCookies();
		const session = await createSession(platform.env.DB, 'user_coach_jude');

		await expect(
			logoutPost({
				locals: { user: null, sessionId: session.sessionId, guest: null },
				platform,
				cookies,
				url: new URL('http://localhost/logout')
			} as unknown as Parameters<typeof logoutPost>[0])
		).rejects.toMatchObject({ status: 303, location: '/' });

		expect(deleted).toContain(SESSION_COOKIE_NAME);
		const row = sqlite
			.prepare('SELECT COUNT(*) AS cnt FROM sessions WHERE id = ?')
			.get(session.sessionId) as { cnt: number };
		expect(row.cnt).toBe(0);
	});

	it('loads room by code and auto-issues guest cookie on direct visit', async () => {
		const { platform } = createTestEnv();
		const { cookies, jar } = createMockCookies();

		const result = (await roomLoad({
			params: { code: 'castle' },
			platform,
			locals: { user: null, sessionId: null, guest: null },
			cookies,
			url: new URL('http://localhost/rooms/castle')
		} as unknown as Parameters<typeof roomLoad>[0])) as {
			room: { joinCode: string; title: string };
			actor: { kind: string; displayName: string };
		};

		expect(result.room.joinCode).toBe('CASTLE');
		expect(result.actor.kind).toBe('guest');
		expect(jar.get(GUEST_COOKIE_NAME)).toBeTruthy();

		await expect(
			roomLoad({
				params: { code: 'ZZZZ99' },
				platform,
				locals: { user: null, sessionId: null, guest: null },
				cookies: createMockCookies().cookies,
				url: new URL('http://localhost/rooms/ZZZZ99')
			} as unknown as Parameters<typeof roomLoad>[0])
		).rejects.toMatchObject({ status: 404 });
	});

	it('rejects new guest joinCode entry with 403 when classroom is locked', async () => {
		const { platform, sqlite } = createTestEnv();
		sqlite
			.prepare(
				`UPDATE classrooms SET status = 'live', settings_json = ? WHERE join_code = 'CASTLE'`
			)
			.run(JSON.stringify({ roomLocked: true }));

		const { cookies } = createMockCookies();
		const res = (await actions.joinCode({
			request: makeFormRequest({ code: 'castle', displayName: 'Intruder' }),
			platform,
			locals: { user: null, sessionId: null, guest: null },
			cookies,
			url: new URL('http://localhost/')
		} as unknown as Parameters<typeof actions.joinCode>[0])) as {
			status: number;
			data: { error: string };
		};

		expect(res.status).toBe(403);
		expect(res.data.error).toBe('This classroom is currently locked by the coach.');
	});
});
