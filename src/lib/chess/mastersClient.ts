export interface MastersMove {
	uci: string;
	san: string;
	white: number;
	draws: number;
	black: number;
	averageRating: number;
}

export interface MastersTopGame {
	id: string;
	winner: 'white' | 'black' | null;
	white: string;
	black: string;
	year: number | null;
}

export interface MastersResponse {
	status: 'ok' | 'illegal_fen' | 'auth_required' | 'unavailable';
	white: number;
	draws: number;
	black: number;
	moves: MastersMove[];
	topGames: MastersTopGame[];
	error?: string;
}

export type ExplorerDb = 'masters' | 'lichess';

export interface ExplorerFilters {
	db: ExplorerDb;
	ratings: number[];
	speeds: string[];
	since: string;
	until: string;
}

export const DEFAULT_EXPLORER_FILTERS: ExplorerFilters = {
	db: 'masters',
	ratings: [1600, 1800, 2000, 2200, 2500],
	speeds: ['blitz', 'rapid', 'classical'],
	since: '',
	until: ''
};

interface LichessMastersRaw {
	white?: number;
	draws?: number;
	black?: number;
	moves?: Array<{
		uci?: string;
		san?: string;
		white?: number;
		draws?: number;
		black?: number;
		averageRating?: number;
	}>;
	topGames?: Array<{
		id?: string;
		winner?: 'white' | 'black' | null;
		white?: { name?: string };
		black?: { name?: string };
		year?: number;
	}>;
}

export function normalizeMastersResponse(raw: unknown): MastersResponse {
	const data = raw as LichessMastersRaw | null | undefined;
	if (!data || !Array.isArray(data.moves)) {
		return {
			status: 'unavailable',
			white: 0,
			draws: 0,
			black: 0,
			moves: [],
			topGames: []
		};
	}

	const moves: MastersMove[] = data.moves.map((m) => ({
		uci: String(m.uci ?? ''),
		san: String(m.san ?? ''),
		white: Number(m.white ?? 0),
		draws: Number(m.draws ?? 0),
		black: Number(m.black ?? 0),
		averageRating: Number(m.averageRating ?? 0)
	}));

	const topGames: MastersTopGame[] = Array.isArray(data.topGames)
		? data.topGames.slice(0, 6).map((g) => ({
				id: String(g.id ?? ''),
				winner: g.winner === 'white' || g.winner === 'black' ? g.winner : null,
				white: String(g.white?.name ?? 'Unknown'),
				black: String(g.black?.name ?? 'Unknown'),
				year: typeof g.year === 'number' ? g.year : null
			}))
		: [];

	return {
		status: 'ok',
		white: Number(data.white ?? 0),
		draws: Number(data.draws ?? 0),
		black: Number(data.black ?? 0),
		moves,
		topGames
	};
}

export async function fetchMastersOpening(
	fen: string,
	options?: {
		classroomCode?: string;
		filters?: ExplorerFilters;
		clientToken?: string;
		signal?: AbortSignal;
	}
): Promise<MastersResponse> {
	const filters = options?.filters ?? DEFAULT_EXPLORER_FILTERS;
	const params = new URLSearchParams({ fen, db: filters.db });
	if (options?.classroomCode) {
		params.set('classroomCode', options.classroomCode);
	}
	if (filters.db === 'lichess') {
		if (filters.ratings.length > 0) params.set('ratings', filters.ratings.join(','));
		if (filters.speeds.length > 0) params.set('speeds', filters.speeds.join(','));
	}
	if (filters.since.trim()) params.set('since', filters.since.trim());
	if (filters.until.trim()) params.set('until', filters.until.trim());

	const headers: Record<string, string> = {};
	if (options?.clientToken?.trim()) {
		headers['x-lichess-token'] = options.clientToken.trim();
	}

	const res = await fetch(`/api/chess/masters?${params.toString()}`, {
		headers,
		signal: options?.signal
	});
	if (!res.ok) {
		const errBody = (await res.json().catch(() => ({}))) as { message?: string };
		return {
			status: 'unavailable',
			white: 0,
			draws: 0,
			black: 0,
			moves: [],
			topGames: [],
			error: errBody.message ?? `Openings request failed (${res.status}).`
		};
	}

	const data = (await res.json()) as MastersResponse;
	if (data.status === 'unavailable' && filters.db === 'masters') {
		try {
			const directUrl = new URL('https://explorer.lichess.ovh/masters');
			directUrl.searchParams.set('fen', fen);
			if (filters.since.trim()) directUrl.searchParams.set('since', filters.since.trim());
			if (filters.until.trim()) directUrl.searchParams.set('until', filters.until.trim());
			const directRes = await fetch(directUrl.toString(), {
				headers: { Accept: 'application/json' },
				signal: options?.signal
			});
			if (directRes.ok) {
				const normalized = normalizeMastersResponse(await directRes.json());
				if (normalized.status === 'ok') return normalized;
			}
		} catch {
			// Return original unavailable response
		}
	}

	return data;
}
