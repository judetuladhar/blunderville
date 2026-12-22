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

function triggerWoodTap(
	ctx: AudioContext,
	startOffsetSec: number,
	centerHz: number,
	qValue: number,
	durationSec: number,
	gainPeak: number
): void {
	const sampleRate = ctx.sampleRate || 44100;
	const frameCount = Math.max(1, Math.floor(sampleRate * durationSec));
	const buffer = ctx.createBuffer(1, frameCount, sampleRate);
	const data = buffer.getChannelData(0);
	const decayFrames = Math.max(1, frameCount * 0.22);

	for (let i = 0; i < frameCount; i += 1) {
		const env = Math.exp(-i / decayFrames);
		data[i] = (Math.random() * 2 - 1) * env;
	}

	const t0 = ctx.currentTime + startOffsetSec;
	const source = ctx.createBufferSource();
	source.buffer = buffer;

	const filter = ctx.createBiquadFilter();
	filter.type = 'bandpass';
	filter.frequency.setValueAtTime(centerHz, t0);
	filter.Q.setValueAtTime(qValue, t0);

	const gain = ctx.createGain();
	gain.gain.setValueAtTime(gainPeak, t0);

	source.connect(filter);
	filter.connect(gain);
	gain.connect(ctx.destination);
	source.start(t0);
	source.stop(t0 + durationSec + 0.004);
}

export function playMoveSound(kind: MoveSoundKind): void {
	const ctx = getAudioContext();
	if (!ctx) return;

	try {
		if (kind === 'move') {
			triggerWoodTap(ctx, 0, 1050, 1.8, 0.028, 0.48);
		} else if (kind === 'capture') {
			triggerWoodTap(ctx, 0, 1380, 1.6, 0.026, 0.56);
			triggerWoodTap(ctx, 0.016, 820, 1.9, 0.032, 0.36);
		} else if (kind === 'castle') {
			triggerWoodTap(ctx, 0, 1020, 1.8, 0.026, 0.45);
			triggerWoodTap(ctx, 0.085, 1140, 1.8, 0.026, 0.48);
		} else {
			triggerWoodTap(ctx, 0, 1220, 1.7, 0.028, 0.52);
			triggerWoodTap(ctx, 0.014, 2150, 2.2, 0.024, 0.3);
		}
	} catch {
		// Ignore browser audio policy errors
	}
}
