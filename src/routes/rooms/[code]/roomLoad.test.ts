// @vitest-environment node
import { readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import { serializeChapterState } from '$lib/chess/chapter';
import { importPgn } from '$lib/chess/pgn';
import { authenticateUser } from '$lib/server/auth/provisioning';
import { load } from './+page.server';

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

function makeCookieJar() {
	const jar = new Map<string, string>();
	return {
		get: (name: string) => jar.get(name),
		set: (name: string, value: string) => {
			jar.set(name, value);
		},
		delete: (name: string) => {
			jar.delete(name);
		},
		getAll: () => Array.from(jar.entries()).map(([name, value]) => ({ name, value })),
		serialize: () => ''
	};
}

describe('Room SSR load (/rooms/[code]/+page.server.ts)', () => {
	it('masks unplayed moves and coachNotes in live SSR payload, and exposes archive on ended rooms', async () => {
		const { platform, sqlite } = createTestEnv();
		const db = platform.env.DB;
		const student = (await authenticateUser(db, 'student_alex', 'blunderville-dev-123'))!;

		const tree = importPgn('1. e4 c5 2. Nf3 d6 *');
		const ser = serializeChapterState(tree);
		sqlite
			.prepare(
				`UPDATE classroom_chapters
				 SET starting_fen = ?, move_tree_json = ?, coach_notes = 'Private SSR Coach Note'
				 WHERE id = 'chap_najdorf_1'`
			)
			.run(ser.startingFen, ser.moveTreeJson);
		sqlite
			.prepare(`UPDATE classrooms SET status = 'live' WHERE id = 'cls_sicilian_basics'`)
			.run();

		const liveData = (await load({
			params: { code: 'CASTLE' },
			platform,
			locals: { user: student, sessionId: 's1', guest: null },
			cookies: makeCookieJar(),
			url: new URL('http://localhost/rooms/CASTLE')
		} as unknown as Parameters<typeof load>[0])) as {
			initialState: { effectivePermissions: { canMove: boolean; moveVisibility: string } };
		};

		const liveRaw = JSON.stringify(liveData.initialState);
		expect(liveRaw).not.toContain('Private SSR Coach Note');
		expect(liveRaw).not.toContain('"Nf3"');
		expect(liveData.initialState.effectivePermissions.moveVisibility).toBe('played_only');

		// Transition to ended -> SSR exposes full completed archive moves without coachNotes, read-only
		sqlite
			.prepare(`UPDATE classrooms SET status = 'ended' WHERE id = 'cls_sicilian_basics'`)
			.run();

		const endedData = (await load({
			params: { code: 'CASTLE' },
			platform,
			locals: { user: student, sessionId: 's1', guest: null },
			cookies: makeCookieJar(),
			url: new URL('http://localhost/rooms/CASTLE')
		} as unknown as Parameters<typeof load>[0])) as {
			initialState: {
				effectivePermissions: { canMove: boolean; canAnnotate: boolean; canChat: boolean };
			};
		};

		const endedRaw = JSON.stringify(endedData.initialState);
		expect(endedRaw).toContain('"Nf3"');
		expect(endedRaw).not.toContain('Private SSR Coach Note');
		expect(endedData.initialState.effectivePermissions.canMove).toBe(false);
		expect(endedData.initialState.effectivePermissions.canAnnotate).toBe(false);
		expect(endedData.initialState.effectivePermissions.canChat).toBe(false);
	});

	it('blocks uninvited guests on invite_only rooms with 403', async () => {
		const { platform, sqlite } = createTestEnv();
		sqlite
			.prepare(`UPDATE classrooms SET visibility = 'invite_only' WHERE id = 'cls_sicilian_basics'`)
			.run();

		await expect(
			load({
				params: { code: 'CASTLE' },
				platform,
				locals: { user: null, sessionId: null, guest: null },
				cookies: makeCookieJar(),
				url: new URL('http://localhost/rooms/CASTLE')
			} as unknown as Parameters<typeof load>[0])
		).rejects.toMatchObject({ status: 403 });
	});
});
