export interface EvalLine {
	pv: string[];
	cp?: number;
	mate?: number;
	depth: number;
}

export interface EvalResponse {
	status: 'ok' | 'illegal_fen' | 'unavailable';
	source?: 'lichess' | 'chess_api';
	depth?: number;
	lines: EvalLine[];
	error?: string;
}

interface LichessPvRaw {
	moves?: string;
	cp?: number;
	mate?: number;
}

interface LichessCloudEvalRaw {
	depth?: number;
	pvs?: LichessPvRaw[];
}

interface ChessApiRaw {
	depth?: number;
	eval?: number;
	mate?: number | null;
	continuationArr?: string[];
	move?: string;
}

export function normalizeLichessCloudEval(raw: unknown): EvalResponse {
	const data = raw as LichessCloudEvalRaw | null | undefined;
	if (!data || !Array.isArray(data.pvs) || data.pvs.length === 0) {
		return { status: 'unavailable', lines: [] };
	}

	const depth = typeof data.depth === 'number' ? data.depth : 0;
	const lines: EvalLine[] = [];

	for (const pvItem of data.pvs) {
		const moves = typeof pvItem.moves === 'string' ? pvItem.moves.trim().split(/\s+/).filter(Boolean) : [];
		if (moves.length === 0) continue;
		const line: EvalLine = { pv: moves, depth };
		if (typeof pvItem.mate === 'number') {
			line.mate = pvItem.mate;
		} else if (typeof pvItem.cp === 'number') {
			line.cp = pvItem.cp;
		}
		lines.push(line);
	}

	if (lines.length === 0) {
		return { status: 'unavailable', lines: [] };
	}

	return { status: 'ok', source: 'lichess', depth, lines };
}

export function normalizeChessApiEval(raw: unknown): EvalResponse {
	const data = raw as ChessApiRaw | null | undefined;
	if (!data) {
		return { status: 'unavailable', lines: [] };
	}

	const pv = Array.isArray(data.continuationArr)
		? data.continuationArr.filter((m): m is string => typeof m === 'string' && m.length > 0)
		: typeof data.move === 'string' && data.move
			? [data.move]
			: [];

	if (pv.length === 0) {
		return { status: 'unavailable', lines: [] };
	}

	const depth = typeof data.depth === 'number' ? data.depth : 12;
	const line: EvalLine = { pv, depth };
	if (typeof data.mate === 'number') {
		line.mate = data.mate;
	} else if (typeof data.eval === 'number') {
		line.cp = Math.round(data.eval * 100);
	}

	return {
		status: 'ok',
		source: 'chess_api',
		depth,
		lines: [line]
	};
}

export async function fetchPositionEval(
	fen: string,
	options?: { multiPv?: number; classroomCode?: string; signal?: AbortSignal }
): Promise<EvalResponse> {
	const res = await fetch('/api/chess/eval', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({
			fen,
			multiPv: options?.multiPv ?? 3,
			classroomCode: options?.classroomCode
		}),
		signal: options?.signal
	});

	if (!res.ok) {
		const errBody = (await res.json().catch(() => ({}))) as { message?: string };
		return {
			status: 'unavailable',
			lines: [],
			error: errBody.message ?? `Evaluation request failed (${res.status}).`
		};
	}

	return (await res.json()) as EvalResponse;
}
