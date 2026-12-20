import { computeSettledLichessPeak, normalizeLichessTelemetry } from '$lib/chess/lichessNormalize';
import { execute, nowIso, queryAll } from '$lib/server/db/client';
import type { ExternalRatingsCacheRow, RatingPlatform, User } from '$lib/types/db';
import type {
	ExternalRatingsSnapshot,
	ExternalRatingStat,
	PlatformTelemetry,
	TimeControlKey
} from '$lib/types/profile';

export { computeSettledLichessPeak, normalizeLichessTelemetry };

export const HANDLE_REGEX = /^[a-zA-Z0-9_-]{2,30}$/;
export const RATINGS_CACHE_TTL_MS = 15 * 60 * 1000;
const FETCH_TIMEOUT_MS = 4000;
const ALLOWED_CONTROLS = new Set<TimeControlKey>(['rapid', 'blitz', 'bullet', 'puzzle']);
const CONTROL_LABELS: Record<TimeControlKey, string> = {
	rapid: 'Rapid',
	blitz: 'Blitz',
	bullet: 'Bullet',
	puzzle: 'Puzzle'
};

export function isValidExternalHandle(handle: string): boolean {
	return HANDLE_REGEX.test(handle.trim());
}

export function normalizeExternalHandle(raw: string | null | undefined): string | null {
	const trimmed = (raw ?? '').trim();
	if (!trimmed) return null;
	return trimmed;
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
	for (const m of modes) {
		if (!m.raw?.last?.rating) continue;
		const wins = m.raw.record?.win ?? 0;
		const losses = m.raw.record?.loss ?? 0;
		const draws = m.raw.record?.draw ?? 0;
		const games = wins + losses + draws;
		const provisional = games < 10;
		const settledBest =
			!provisional && m.raw.best?.rating ? Math.round(m.raw.best.rating) : undefined;
		ratings.push({
			control: m.control,
			label: m.label,
			rating: Math.round(m.raw.last.rating),
			best: settledBest,
			wins,
			losses,
			draws,
			games,
			provisional
		});
	}

	if (data.tactics?.highest?.rating) {
		ratings.push({
			control: 'puzzle',
			label: 'Puzzle',
			rating: Math.round(data.tactics.highest.rating)
		});
	}

	return {
		platform: 'chesscom',
		handle,
		status: 'ok',
		ratings,
		series: [],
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
		if (userRes.status === 429) {
			return {
				platform: 'lichess',
				handle,
				status: 'rate_limited',
				ratings: [],
				series: [],
				fetchedAt,
				error: 'Lichess rate-limited server sync; browser fallback ready.'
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
		if (res.status === 429) {
			return {
				platform: 'chesscom',
				handle,
				status: 'rate_limited',
				ratings: [],
				series: [],
				fetchedAt,
				error: 'Chess.com rate-limited the request. Try again shortly.'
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
			if (r.control === 'rapid' || r.control === 'blitz' || r.control === 'bullet') {
				candidates.push(r.rating);
			}
		}
	}
	return candidates.length > 0 ? Math.max(...candidates) : null;
}

function parseCacheRow(row: ExternalRatingsCacheRow): PlatformTelemetry | null {
	try {
		const raw = JSON.parse(row.current_ratings_json) as ExternalRatingStat[];
		const filtered = Array.isArray(raw)
			? raw.filter((item) => ALLOWED_CONTROLS.has(item.control))
			: [];
		return {
			platform: row.platform,
			handle: row.handle,
			status: 'ok',
			ratings: filtered,
			series: [],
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
		) VALUES (?, ?, ?, ?, '[]', ?)
		ON CONFLICT(user_id, platform) DO UPDATE SET
			handle = excluded.handle,
			current_ratings_json = excluded.current_ratings_json,
			history_json = '[]',
			fetched_at = excluded.fetched_at`,
		[userId, tel.platform, tel.handle, JSON.stringify(tel.ratings), tel.fetchedAt]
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
			lichess = fetched;
		} else if (fetched.status === 'not_found' || !lichess) {
			lichess = fetched;
		}
	}

	let chesscom = cached.chesscom;
	if (user.chesscomUsername && (force || !isFresh(chesscom))) {
		const fetched = await fetchChesscomTelemetry(user.chesscomUsername);
		if (fetched.status === 'ok') {
			await upsertCacheRow(db, user.id, fetched);
			chesscom = fetched;
		} else if (fetched.status === 'not_found' || !chesscom) {
			chesscom = fetched;
		}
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

export async function saveValidatedLichessClientCache(
	db: D1Database,
	targetUser: User,
	handle: string,
	rawRatings: unknown
): Promise<PlatformTelemetry> {
	if (!targetUser.lichessUsername) {
		throw new Error('Target profile has no linked Lichess username.');
	}
	const cleanHandle = handle.trim();
	if (cleanHandle.toLowerCase() !== targetUser.lichessUsername.toLowerCase()) {
		throw new Error('Submitted Lichess handle does not match profile handle.');
	}
	if (!Array.isArray(rawRatings) || rawRatings.length > 4) {
		throw new Error('Invalid ratings payload.');
	}

	const seen = new Set<TimeControlKey>();
	const validated: ExternalRatingStat[] = [];
	for (const entry of rawRatings) {
		if (!entry || typeof entry !== 'object') {
			throw new Error('Invalid rating entry.');
		}
		const rec = entry as Record<string, unknown>;
		const control = rec.control as TimeControlKey;
		if (!ALLOWED_CONTROLS.has(control) || seen.has(control)) {
			throw new Error('Invalid or duplicate rating control.');
		}
		seen.add(control);

		const rating = typeof rec.rating === 'number' ? Math.round(rec.rating) : NaN;
		if (!Number.isFinite(rating) || rating < 100 || rating > 4000) {
			throw new Error('Rating must be between 100 and 4000.');
		}

		let best: number | undefined;
		if (rec.best !== undefined && rec.best !== null) {
			const roundedBest = typeof rec.best === 'number' ? Math.round(rec.best) : NaN;
			if (!Number.isFinite(roundedBest) || roundedBest < 100 || roundedBest > 4000) {
				throw new Error('Peak rating must be between 100 and 4000.');
			}
			best = roundedBest;
		}

		let games: number | undefined;
		if (rec.games !== undefined && rec.games !== null) {
			const roundedGames = typeof rec.games === 'number' ? Math.round(rec.games) : NaN;
			if (!Number.isFinite(roundedGames) || roundedGames < 0 || roundedGames > 1_000_000) {
				throw new Error('Games count out of bounds.');
			}
			games = roundedGames;
		}

		validated.push({
			control,
			label: CONTROL_LABELS[control],
			rating,
			best,
			games,
			provisional: Boolean(rec.provisional)
		});
	}

	const telemetry: PlatformTelemetry = {
		platform: 'lichess',
		handle: targetUser.lichessUsername,
		status: 'ok',
		ratings: validated,
		series: [],
		fetchedAt: nowIso()
	};

	await upsertCacheRow(db, targetUser.id, telemetry);
	const cached = await getCachedRatingsSnapshot(db, targetUser);
	const peakElo = computePeakElo(telemetry, cached.chesscom) ?? targetUser.selfReportedElo ?? null;
	if (peakElo !== null) {
		await execute(db, `UPDATE users SET cached_elo = ?, updated_at = ? WHERE id = ?`, [
			peakElo,
			nowIso(),
			targetUser.id
		]);
	}

	return telemetry;
}
