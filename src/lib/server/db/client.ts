import {
	DEFAULT_THEME_PREFS,
	parseChessTempoRatings,
	type ThemePrefs,
	type User,
	type UserRow
} from '$lib/types/db';

/**
 * Extracts the D1 database binding from SvelteKit's Cloudflare platform context.
 */
export function getDb(platform: App.Platform | undefined): D1Database {
	const db = platform?.env?.DB;
	if (!db) {
		throw new Error('Cloudflare D1 binding (DB) is unavailable in this environment.');
	}
	return db;
}

export async function queryFirst<T>(
	db: D1Database,
	sql: string,
	params: readonly unknown[] = []
): Promise<T | null> {
	const stmt = params.length > 0 ? db.prepare(sql).bind(...params) : db.prepare(sql);
	const row = await stmt.first<T>();
	return row ?? null;
}

export async function queryAll<T>(
	db: D1Database,
	sql: string,
	params: readonly unknown[] = []
): Promise<T[]> {
	const stmt = params.length > 0 ? db.prepare(sql).bind(...params) : db.prepare(sql);
	const result = await stmt.all<T>();
	return result.results;
}

export async function execute(
	db: D1Database,
	sql: string,
	params: readonly unknown[] = []
): Promise<D1Result> {
	const stmt = params.length > 0 ? db.prepare(sql).bind(...params) : db.prepare(sql);
	return stmt.run();
}

export function parseJsonSafe<T>(raw: string | null | undefined, fallback: T): T {
	if (!raw) {
		return fallback;
	}
	try {
		return JSON.parse(raw) as T;
	} catch {
		return fallback;
	}
}

export function nowIso(): string {
	return new Date().toISOString();
}

export function mapUserRow(row: UserRow): User {
	return {
		id: row.id,
		username: row.username,
		displayName: row.display_name,
		connectCode: row.connect_code ?? null,
		roles: {
			isAdmin: row.is_admin === 1,
			isCoach: row.is_coach === 1,
			isStudent: row.is_student === 1
		},
		parentEmail: row.parent_email,
		chesscomUsername: row.chesscom_username,
		lichessUsername: row.lichess_username,
		chesstempoUsername: row.chesstempo_username ?? null,
		chesstempoRatings: parseChessTempoRatings(row.chesstempo_ratings_json),
		bio: row.bio,
		selfReportedElo: row.self_reported_elo ?? null,
		cachedElo: row.cached_elo ?? null,
		hasRecoveryKey: Boolean(row.recovery_key_hash),
		kidModeEnabled: row.kid_mode_enabled === 1,
		hasGuardianPin: Boolean(row.guardian_pin_hash),
		themePrefs: parseJsonSafe<ThemePrefs>(row.theme_prefs_json, DEFAULT_THEME_PREFS),
		createdByUserId: row.created_by_user_id,
		lastSeenAt: row.last_seen_at,
		createdAt: row.created_at,
		updatedAt: row.updated_at
	};
}
