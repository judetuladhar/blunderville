import type { EvalLine, EvalResponse } from './evalClient';

export interface WdlProbabilities {
	winPct: number;
	drawPct: number;
	lossPct: number;
}

/**
 * Computes approximate White Win / Draw / Loss percentages from centipawn or mate score.
 */
export function computeWdlFromScore(line: EvalLine | null): WdlProbabilities | null {
	if (!line) return null;
	if (typeof line.mate === 'number') {
		return line.mate > 0
			? { winPct: 99, drawPct: 1, lossPct: 0 }
			: { winPct: 0, drawPct: 1, lossPct: 99 };
	}
	if (typeof line.cp !== 'number') return null;

	const pawns = line.cp / 100;
	const winRaw = 1 / (1 + Math.exp(-1.1 * pawns));
	const lossRaw = 1 / (1 + Math.exp(1.1 * pawns));
	const drawFactor = Math.max(0.05, 0.36 * Math.exp(-0.22 * pawns * pawns));
	const total = winRaw + lossRaw + drawFactor;

	const winPct = Math.round((winRaw / total) * 100);
	const lossPct = Math.round((lossRaw / total) * 100);
	const drawPct = Math.max(0, 100 - winPct - lossPct);
	return { winPct, drawPct, lossPct };
}

const STOCKFISH_CDN_URL = 'https://cdn.jsdelivr.net/npm/stockfish.js@10.0.2/stockfish.js';

function createStockfishWorker(): Worker | null {
	if (typeof window === 'undefined' || typeof Worker === 'undefined') return null;
	try {
		const blob = new Blob([`importScripts('${STOCKFISH_CDN_URL}');`], {
			type: 'application/javascript'
		});
		const url = URL.createObjectURL(blob);
		const worker = new Worker(url);
		URL.revokeObjectURL(url);
		return worker;
	} catch {
		return null;
	}
}

function parseInfoLine(raw: string, turn: 'w' | 'b'): { depth: number; multipv: number; line: EvalLine } | null {
	if (!raw.startsWith('info ') || !raw.includes(' pv ') || !raw.includes(' score ')) return null;
	const depthMatch = /\bdepth (\d+)/.exec(raw);
	const pvIdx = raw.indexOf(' pv ');
	if (!depthMatch || pvIdx === -1) return null;

	const depth = Number.parseInt(depthMatch[1], 10);
	const multipvMatch = /\bmultipv (\d+)/.exec(raw);
	const multipv = multipvMatch ? Number.parseInt(multipvMatch[1], 10) : 1;
	const pv = raw.slice(pvIdx + 4).trim().split(/\s+/).filter(Boolean);
	if (pv.length === 0) return null;

	const sign = turn === 'b' ? -1 : 1;
	const mateMatch = /\bscore mate (-?\d+)/.exec(raw);
	const cpMatch = /\bscore cp (-?\d+)/.exec(raw);

	const line: EvalLine = { depth, pv };
	if (mateMatch) {
		line.mate = Number.parseInt(mateMatch[1], 10) * sign;
	} else if (cpMatch) {
		line.cp = Number.parseInt(cpMatch[1], 10) * sign;
	} else {
		return null;
	}

	return { depth, multipv, line };
}

export async function evaluateLocalPosition(
	fen: string,
	options: {
		multiPv: number;
		targetDepth: number;
		onUpdate: (res: EvalResponse) => void;
		signal?: AbortSignal;
	}
): Promise<EvalResponse> {
	const worker = createStockfishWorker();
	if (!worker) {
		return {
			status: 'unavailable',
			lines: [],
			error: 'Browser WebWorker Stockfish is unavailable.'
		};
	}

	const turn: 'w' | 'b' = fen.trim().split(/\s+/)[1] === 'b' ? 'b' : 'w';
	const linesMap = new Map<number, EvalLine>();
	let maxDepth = 0;

	return new Promise<EvalResponse>((resolve) => {
		let settled = false;

		const cleanup = (finalRes: EvalResponse) => {
			if (settled) return;
			settled = true;
			try {
				worker.postMessage('stop');
				worker.terminate();
			} catch {
				// Ignore termination errors
			}
			resolve(finalRes);
		};

		if (options.signal) {
			if (options.signal.aborted) {
				cleanup({ status: 'unavailable', lines: [] });
				return;
			}
			options.signal.addEventListener('abort', () => cleanup({ status: 'unavailable', lines: [] }), {
				once: true
			});
		}

		worker.onmessage = (event: MessageEvent<string>) => {
			const text = typeof event.data === 'string' ? event.data : '';
			const parsed = parseInfoLine(text, turn);
			if (parsed) {
				maxDepth = Math.max(maxDepth, parsed.depth);
				linesMap.set(parsed.multipv, parsed.line);
				const ordered = [...linesMap.entries()]
					.sort((a, b) => a[0] - b[0])
					.slice(0, options.multiPv)
					.map(([, l]) => l);
				options.onUpdate({
					status: 'ok',
					depth: maxDepth,
					lines: ordered
				});
			} else if (text.startsWith('bestmove ')) {
				const ordered = [...linesMap.entries()]
					.sort((a, b) => a[0] - b[0])
					.slice(0, options.multiPv)
					.map(([, l]) => l);
				cleanup({
					status: ordered.length > 0 ? 'ok' : 'unavailable',
					depth: maxDepth || options.targetDepth,
					lines: ordered
				});
			}
		};

		worker.onerror = () => {
			cleanup({
				status: 'unavailable',
				lines: [],
				error: 'Local Stockfish worker failed to load.'
			});
		};

		worker.postMessage('uci');
		worker.postMessage(`setoption name MultiPV value ${Math.max(1, Math.min(5, options.multiPv))}`);
		worker.postMessage(`position fen ${fen}`);
		worker.postMessage(`go depth ${Math.max(10, Math.min(22, options.targetDepth))}`);
	});
}
