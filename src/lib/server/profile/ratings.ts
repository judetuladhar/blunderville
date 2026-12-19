import { execute, nowIso, queryAll } from '$lib/server/db/client';
import type { ExternalRatingsCacheRow, RatingPlatform, User } from '$lib/types/db';
import type {
	ExternalRatingsSnapshot,
	ExternalRatingStat,
	PlatformTelemetry,
	RatingHistoryPoint,
	RatingSeries,
	TimeControlKey
} from '$lib/types/profile';

export const HANDLE_REGEX = /^[a-zA-Z0-9_-]{2,30}$/;
export const RATINGS_CACHE_TTL_MS = 15 * 60 * 1000;
const FETCH_TIMEOUT_MS = 4000;

export function isValidExternalHandle(handle: string): boolean {
	return HANDLE_REGEX.test(handle.trim());
}

export function normalizeExternalHandle(raw: string | null | undefined): string | null {
	const trimmed = (raw ?? '').trim();
	if (!trimmed) return null;
	return trimmed;
}

const LICHESS_PERF_KEYS: Array<{ apiKey: string; control: TimeControlKey; label: string }> = [
	{ apiKey: 'rapid', control: 'rapid', label: 'Rapid' },
	{ apiKey: 'blitz', control: 'blitz', label: 'Blitz' },
	{ apiKey: 'bullet', control: 'bullet', label: 'Bullet' },
	{ apiKey: 'classical', control: 'classical', label: 'Classical' },
	{ apiKey: 'puzzle', control: 'puzzle', label: 'Puzzles' }
];

const LICHESS_HISTORY_MAP: Record<string, { control: TimeControlKey; label: string }> = {
	Rapid: { control: 'rapid', label: 'Rapid' },
	Blitz: { control: 'blitz', label: 'Blitz' },
	Bullet: { control: 'bullet', label: 'Bullet' },
	Classical: { control: 'classical', label: 'Classical' },
	Puzzles: { control: 'puzzle', label: 'Puzzles' }
};

export function normalizeLichessTelemetry(
	handle: string,
	userPayload: unknown,
	historyPayload: unknown,
	fetchedAt = nowIso()
): PlatformTelemetry {
	const userObj = (userPayload ?? {}) as {
		perfs?: Record<string, { rating?: number; games?: number }>;
	};
	const ratings: ExternalRatingStat[] = [];

	if (userObj.perfs && typeof userObj.perfs === 'object') {
		for (const item of LICHESS_PERF_KEYS) {
			const perf = userObj.perfs[item.apiKey];
			if (perf && typeof perf.rating === 'number' && (perf.games ?? 0) > 0) {
				ratings.push({
					control: item.control,
					label: item.label,
					rating: Math.round(perf.rating),
					games: typeof perf.games === 'number' ? perf.games : undefined
				});
			}
		}
	}

	const series: RatingSeries[] = [];
	if (Array.isArray(historyPayload)) {
		for (const entry of historyPayload) {
			const row = entry as { name?: string; points?: number[][] };
			const meta = row.name ? LICHESS_HISTORY_MAP[row.name] : undefined;
			if (!meta || !Array.isArray(row.points) || row.points.length === 0) continue;
			const points: RatingHistoryPoint[] = [];
			for (const pt of row.points.slice(-120)) {
				if (!Array.isArray(pt) || pt.length < 4) continue;
				const [year, monthZero, day, rating] = pt;
				const date = `${year}-${String(monthZero + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
				points.push({ date, rating: Math.round(rating) });
			}
			if (points.length > 0) {
				series.push({
					platform: 'lichess',
					control: meta.control,
					label: `Lichess ${meta.label}`,
					points
				});
			}
		}
	}

	return {
		platform: 'lichess',
		handle,
		status: 'ok',
		ratings,
		series,
		fetchedAt
	};
}

interface ChesscomModeRaw {
	last?: { rating?: number; date?: number };
	best?: { rating?: number; date?: number };
	record?: { win?: number; loss?: number; draw?: number };
}

export function normalizeChesscomTelemetry(
	handle: string,
	statsPayload: unknown,
	fetchedAt = nowIso()
): PlatformTelemetry {
	const data = (statsPayload ?? {}) as {
		chess_rapid?: ChesscomModeRaw;
		chess_blitz?: ChesscomModeRaw;
		chess_bullet?: ChesscomModeRaw;
		tactics?: { highest?: { rating?: number; date?: number }; lowest?: { rating?: number } };
	};

	const modes: Array<{ raw?: ChesscomModeRaw; control: TimeControlKey; label: string }> = [
		{ raw: data.chess_rapid, control: 'rapid', label: 'Rapid' },
		{ raw: data.chess_blitz, control: 'blitz', label: 'Blitz' },
		{ raw: data.chess_bullet, control: 'bullet', label: 'Bullet' }
	];

	const ratings: ExternalRatingStat[] = [];
	const series: RatingSeries[] = [];

	for (const m of modes) {
		if (!m.raw?.last?.rating) continue;
		const wins = m.raw.record?.win ?? 0;
		const losses = m.raw.record?.loss ?? 0;
		const draws = m.raw.record?.draw ?? 0;
		ratings.push({
			control: m.control,
			label: m.label,
			rating: Math.round(m.raw.last.rating),
			best: m.raw.best?.rating ? Math.round(m.raw.best.rating) : undefined,
			wins,
			losses,
			draws,
			games: wins + losses + draws
		});

		const pts: RatingHistoryPoint[] = [];
		if (m.raw.best?.rating && m.raw.best?.date) {
			pts.push({
				date: new Date(m.raw.best.date * 1000).toISOString().slice(0, 10),
				rating: Math.round(m.raw.best.rating)
			});
		}
		if (m.raw.last?.rating) {
			const lastDate = m.raw.last.date
				? new Date(m.raw.last.date * 1000).toISOString().slice(0, 10)
				: fetchedAt.slice(0, 10);
			pts.push({ date: lastDate, rating: Math.round(m.raw.last.rating) });
		}
		pts.sort((a, b) => a.date.localeCompare(b.date));
		if (pts.length > 0) {
			series.push({
				platform: 'chesscom',
				control: m.control,
				label: `Chess.com ${m.label}`,
				points: pts
			});
		}
	}

	if (data.tactics?.highest?.rating) {
		ratings.push({
			control: 'puzzle',
			label: 'Puzzles',
			rating: Math.round(data.tactics.highest.rating)
		});
	}

	return {
		platform: 'chesscom',
		handle,
		status: 'ok',
		ratings,
		series,
		fetchedAt
	};
}

export async function fetchLichessTelemetry(handle: string): Promise<PlatformTelemetry> {
	const fetchedAt = nowIso();
	if (!isValidExternalHandle(handle)) {
		return {
			platform: 'lichess',
			handle,
			status: 'not_found',
			ratings: [],
			series: [],
			fetchedAt,
			error: 'Invalid Lichess username format.'
		};
	}

	const cleanHandle = handle.trim().toLowerCase();
	try {
		const userRes = await fetch(`https://lichess.org/api/user/${encodeURIComponent(cleanHandle)}`, {
			headers: {
				Accept: 'application/json',
				'User-Agent': 'BlundervilleChessClassroom/2.0 (https://blunderville.com)'
			},
			signal: AbortSignal.timeout(FETCH_TIMEOUT_MS)
		});
		if (userRes.status === 404) {
			return {
				platform: 'lichess',
				handle,
				status: 'not_found',
				ratings: [],
				series: [],
				fetchedAt,
				error: 'Lichess account not found.'
			};
		}
		if (!userRes.ok) {
			return {
				platform: 'lichess',
				handle,
				status: 'unavailable',
				ratings: [],
				series: [],
				fetchedAt,
				error: `Lichess returned status ${userRes.status}.`
			};
		}

		const userPayload = await userRes.json();
		let historyPayload: unknown = [];
		try {
			const histRes = await fetch(
				`https://lichess.org/api/user/${encodeURIComponent(cleanHandle)}/rating-history`,
				{
					headers: {
						Accept: 'application/json',
						'User-Agent': 'BlundervilleChessClassroom/2.0 (https://blunderville.com)'
					},
					signal: AbortSignal.timeout(FETCH_TIMEOUT_MS)
				}
			);
			if (histRes.ok) {
				historyPayload = await histRes.json();
			}
		} catch {
			// History optional if user profile succeeded
		}

		return normalizeLichessTelemetry(handle, userPayload, historyPayload, fetchedAt);
	} catch {
		return {
			platform: 'lichess',
			handle,
			status: 'unavailable',
			ratings: [],
			series: [],
			fetchedAt,
			error: 'Lichess API timed out or is unavailable.'
		};
	}
}

export async function fetchChesscomTelemetry(handle: string): Promise<PlatformTelemetry> {
	const fetchedAt = nowIso();
	if (!isValidExternalHandle(handle)) {
		return {
			platform: 'chesscom',
			handle,
			status: 'not_found',
			ratings: [],
			series: [],
			fetchedAt,
			error: 'Invalid Chess.com username format.'
		};
	}

	try {
		const res = await fetch(
			`https://api.chess.com/pub/player/${encodeURIComponent(handle.toLowerCase())}/stats`,
			{
				headers: {
					Accept: 'application/json',
					'User-Agent': 'BlundervilleChessClassroom/2.0 (https://blunderville.com)'
				},
				signal: AbortSignal.timeout(FETCH_TIMEOUT_MS)
			}
		);
		if (res.status === 404) {
			return {
				platform: 'chesscom',
				handle,
				status: 'not_found',
				ratings: [],
				series: [],
				fetchedAt,
				error: 'Chess.com account not found.'
			};
		}
		if (!res.ok) {
			return {
				platform: 'chesscom',
				handle,
				status: 'unavailable',
				ratings: [],
				series: [],
				fetchedAt,
				error: `Chess.com returned status ${res.status}.`
			};
		}
		const payload = await res.json();
		return normalizeChesscomTelemetry(handle, payload, fetchedAt);
	} catch {
		return {
			platform: 'chesscom',
			handle,
			status: 'unavailable',
			ratings: [],
			series: [],
			fetchedAt,
			error: 'Chess.com API timed out or is unavailable.'
		};
	}
}

function computePeakElo(
	lichess: PlatformTelemetry | null,
	chesscom: PlatformTelemetry | null
): number | null {
	const candidates: number[] = [];
	for (const tel of [lichess, chesscom]) {
		if (!tel) continue;
		for (const r of tel.ratings) {
			if (r.control === 'rapid' || r.control === 'blitz' || r.control === 'classical') {
				candidates.push(r.rating);
			}
		}
	}
	return candidates.length > 0 ? Math.max(...candidates) : null;
}

function parseCacheRow(row: ExternalRatingsCacheRow): PlatformTelemetry | null {
	try {
		const ratings = JSON.parse(row.current_ratings_json) as ExternalRatingStat[];
		const series = JSON.parse(row.history_json) as RatingSeries[];
		return {
			platform: row.platform,
			handle: row.handle,
			status: 'ok',
			ratings: Array.isArray(ratings) ? ratings : [],
			series: Array.isArray(series) ? series : [],
			fetchedAt: row.fetched_at
		};
	} catch {
		return null;
	}
}

export async function invalidateExternalRatingsCache(
	db: D1Database,
	userId: string,
	platform?: RatingPlatform
): Promise<void> {
	if (platform) {
		await execute(
			db,
			`DELETE FROM external_ratings_cache WHERE user_id = ? AND platform = ?`,
			[userId, platform]
		);
		return;
	}
	await execute(db, `DELETE FROM external_ratings_cache WHERE user_id = ?`, [userId]);
}

async function upsertCacheRow(
	db: D1Database,
	userId: string,
	tel: PlatformTelemetry
): Promise<void> {
	if (tel.status !== 'ok') return;
	await execute(
		db,
		`INSERT INTO external_ratings_cache (
			user_id, platform, handle, current_ratings_json, history_json, fetched_at
		) VALUES (?, ?, ?, ?, ?, ?)
		ON CONFLICT(user_id, platform) DO UPDATE SET
			handle = excluded.handle,
			current_ratings_json = excluded.current_ratings_json,
			history_json = excluded.history_json,
			fetched_at = excluded.fetched_at`,
		[
			userId,
			tel.platform,
			tel.handle,
			JSON.stringify(tel.ratings),
			JSON.stringify(tel.series),
			tel.fetchedAt
		]
	);
}

export async function getCachedRatingsSnapshot(
	db: D1Database,
	user: User
): Promise<ExternalRatingsSnapshot> {
	const rows = await queryAll<ExternalRatingsCacheRow>(
		db,
		`SELECT * FROM external_ratings_cache WHERE user_id = ?`,
		[user.id]
	);

	const byPlatform = new Map<RatingPlatform, PlatformTelemetry>();
	for (const row of rows) {
		const parsed = parseCacheRow(row);
		if (parsed) {
			byPlatform.set(row.platform, parsed);
		}
	}

	const lichess =
		user.lichessUsername &&
		byPlatform.get('lichess')?.handle.toLowerCase() === user.lichessUsername.toLowerCase()
			? (byPlatform.get('lichess') ?? null)
			: null;

	const chesscom =
		user.chesscomUsername &&
		byPlatform.get('chesscom')?.handle.toLowerCase() === user.chesscomUsername.toLowerCase()
			? (byPlatform.get('chesscom') ?? null)
			: null;

	return {
		lichess,
		chesscom,
		peakElo: computePeakElo(lichess, chesscom) ?? user.cachedElo ?? user.selfReportedElo
	};
}

export async function syncExternalRatingsForUser(
	db: D1Database,
	user: User,
	options?: { force?: boolean }
): Promise<ExternalRatingsSnapshot> {
	const cached = await getCachedRatingsSnapshot(db, user);
	const nowMs = Date.now();
	const force = Boolean(options?.force);

	const isFresh = (tel: PlatformTelemetry | null) =>
		Boolean(tel && nowMs - Date.parse(tel.fetchedAt) < RATINGS_CACHE_TTL_MS);

	let lichess = cached.lichess;
	if (user.lichessUsername && (force || !isFresh(lichess))) {
		const fetched = await fetchLichessTelemetry(user.lichessUsername);
		if (fetched.status === 'ok') {
			await upsertCacheRow(db, user.id, fetched);
		}
		lichess = fetched;
	}

	let chesscom = cached.chesscom;
	if (user.chesscomUsername && (force || !isFresh(chesscom))) {
		const fetched = await fetchChesscomTelemetry(user.chesscomUsername);
		if (fetched.status === 'ok') {
			await upsertCacheRow(db, user.id, fetched);
		}
		chesscom = fetched;
	}

	const peakElo = computePeakElo(lichess, chesscom);
	const nextCachedElo = peakElo ?? user.selfReportedElo ?? null;
	if (nextCachedElo !== null) {
		await execute(db, `UPDATE users SET cached_elo = ?, updated_at = ? WHERE id = ?`, [
			nextCachedElo,
			nowIso(),
			user.id
		]);
	}

	return {
		lichess,
		chesscom,
		peakElo: nextCachedElo
	};
}
