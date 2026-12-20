import type { ExternalRatingStat, PlatformTelemetry, TimeControlKey } from '$lib/types/profile';

const LICHESS_PERF_KEYS: Array<{ apiKey: string; control: TimeControlKey; label: string }> = [
	{ apiKey: 'rapid', control: 'rapid', label: 'Rapid' },
	{ apiKey: 'blitz', control: 'blitz', label: 'Blitz' },
	{ apiKey: 'bullet', control: 'bullet', label: 'Bullet' },
	{ apiKey: 'puzzle', control: 'puzzle', label: 'Puzzle' }
];

const LICHESS_HISTORY_MAP: Record<string, TimeControlKey> = {
	Rapid: 'rapid',
	Blitz: 'blitz',
	Bullet: 'bullet',
	Puzzles: 'puzzle'
};

/**
 * Computes a settled all-time peak rating from Lichess rating-history tuples,
 * skipping the initial provisional settling window so day-1 1500 drops do not
 * report as false all-time peaks.
 */
export function computeSettledLichessPeak(
	points: number[][] | undefined,
	currentRating: number,
	games: number,
	isProvisional: boolean
): number | undefined {
	if (isProvisional || games < 10) {
		return undefined;
	}
	const ratings: number[] = [];
	if (Array.isArray(points)) {
		for (const pt of points) {
			if (Array.isArray(pt) && pt.length >= 4 && typeof pt[3] === 'number' && Number.isFinite(pt[3])) {
				ratings.push(Math.round(pt[3]));
			}
		}
	}
	const settled = ratings.length >= 8 ? ratings.slice(5) : ratings;
	return settled.length > 0 ? Math.max(...settled, currentRating) : currentRating;
}

export function normalizeLichessTelemetry(
	handle: string,
	userPayload: unknown,
	historyPayload: unknown,
	fetchedAt = new Date().toISOString()
): PlatformTelemetry {
	const userObj = (userPayload ?? {}) as {
		perfs?: Record<string, { rating?: number; games?: number; prov?: boolean }>;
	};

	const historyByControl = new Map<TimeControlKey, number[][]>();
	if (Array.isArray(historyPayload)) {
		for (const entry of historyPayload) {
			const row = entry as { name?: string; points?: number[][] };
			const control = row.name ? LICHESS_HISTORY_MAP[row.name] : undefined;
			if (control && Array.isArray(row.points)) {
				historyByControl.set(control, row.points);
			}
		}
	}

	const ratings: ExternalRatingStat[] = [];
	if (userObj.perfs && typeof userObj.perfs === 'object') {
		for (const item of LICHESS_PERF_KEYS) {
			const perf = userObj.perfs[item.apiKey];
			const games = typeof perf?.games === 'number' ? perf.games : 0;
			if (!perf || typeof perf.rating !== 'number' || games <= 0) continue;
			const currentRating = Math.round(perf.rating);
			const provisional = Boolean(perf.prov) || games < 10;
			const best = computeSettledLichessPeak(
				historyByControl.get(item.control),
				currentRating,
				games,
				provisional
			);
			ratings.push({
				control: item.control,
				label: item.label,
				rating: currentRating,
				best,
				games,
				provisional
			});
		}
	}

	return {
		platform: 'lichess',
		handle,
		status: 'ok',
		ratings,
		series: [],
		fetchedAt
	};
}
