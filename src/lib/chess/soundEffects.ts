import { findCheckedKingSquare, parseFenToBoard } from './fen';

export type MoveSoundKind = 'move' | 'capture' | 'castle' | 'check';

const CASTLE_KEYS = new Set(['e1g1', 'e1c1', 'e8g8', 'e8c8']);

export function classifyMoveSound(
	prevFen: string,
	currFen: string,
	lastMove: { from: string; to: string } | null
): MoveSoundKind | null {
	if (!prevFen || !currFen || prevFen === currFen || !lastMove) {
		return null;
	}

	const prevMap = parseFenToBoard(prevFen);
	const currMap = parseFenToBoard(currFen);

	const allSquares = new Set([...Object.keys(prevMap), ...Object.keys(currMap)]);
	let changedSquares = 0;
	for (const sq of allSquares) {
		const a = prevMap[sq];
		const b = currMap[sq];
		if (!a && !b) continue;
		if (!a || !b || a.color !== b.color || a.type !== b.type) {
			changedSquares += 1;
		}
	}

	if (changedSquares === 0 || changedSquares > 4) {
		return null;
	}

	if (findCheckedKingSquare(currFen) !== null) {
		return 'check';
	}

	const moveKey = `${lastMove.from}${lastMove.to}`;
	if (CASTLE_KEYS.has(moveKey) && prevMap[lastMove.from]?.type === 'k') {
		return 'castle';
	}

	if (Object.keys(currMap).length < Object.keys(prevMap).length) {
		return 'capture';
	}

	return 'move';
}

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
	if (typeof window === 'undefined') return null;
	const AudioCtor =
		window.AudioContext ??
		(window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
	if (!AudioCtor) return null;
	try {
		if (!sharedCtx) {
			sharedCtx = new AudioCtor();
		}
		if (sharedCtx.state === 'suspended') {
			void sharedCtx.resume().catch(() => undefined);
		}
		return sharedCtx;
	} catch {
		return null;
	}
}

function triggerWoodClack(
	ctx: AudioContext,
	startOffsetSec: number,
	freqStart: number,
	freqEnd: number,
	durationSec: number,
	gainPeak: number
): void {
	const t0 = ctx.currentTime + startOffsetSec;
	const osc = ctx.createOscillator();
	const gain = ctx.createGain();
	osc.type = 'triangle';
	osc.frequency.setValueAtTime(freqStart, t0);
	osc.frequency.exponentialRampToValueAtTime(freqEnd, t0 + durationSec);

	gain.gain.setValueAtTime(0.0001, t0);
	gain.gain.linearRampToValueAtTime(gainPeak, t0 + 0.004);
	gain.gain.exponentialRampToValueAtTime(0.0001, t0 + durationSec);

	osc.connect(gain);
	gain.connect(ctx.destination);
	osc.start(t0);
	osc.stop(t0 + durationSec + 0.005);
}

export function playMoveSound(kind: MoveSoundKind): void {
	const ctx = getAudioContext();
	if (!ctx) return;

	try {
		if (kind === 'move') {
			triggerWoodClack(ctx, 0, 260, 115, 0.045, 0.16);
		} else if (kind === 'capture') {
			triggerWoodClack(ctx, 0, 420, 140, 0.035, 0.2);
			triggerWoodClack(ctx, 0.018, 220, 95, 0.045, 0.14);
		} else if (kind === 'castle') {
			triggerWoodClack(ctx, 0, 250, 110, 0.042, 0.15);
			triggerWoodClack(ctx, 0.075, 290, 125, 0.042, 0.16);
		} else {
			triggerWoodClack(ctx, 0, 310, 130, 0.045, 0.16);
			triggerWoodClack(ctx, 0.015, 580, 420, 0.075, 0.11);
		}
	} catch {
		// Ignore browser audio policy errors
	}
}
