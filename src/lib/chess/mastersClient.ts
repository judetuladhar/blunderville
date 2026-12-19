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
	status: 'ok' | 'illegal_fen' | 'unavailable';
	white: number;
	draws: number;
	black: number;
	moves: MastersMove[];
	topGames: MastersTopGame[];
	error?: string;
}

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
	options?: { classroomCode?: string; signal?: AbortSignal }
): Promise<MastersResponse> {
	const params = new URLSearchParams({ fen });
	if (options?.classroomCode) {
		params.set('classroomCode', options.classroomCode);
	}
	const res = await fetch(`/api/chess/masters?${params.toString()}`, {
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
	return (await res.json()) as MastersResponse;
}
