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
const decodedBuffers: Partial<Record<'move' | 'capture', AudioBuffer>> = {};
const bufferLoads: Partial<Record<'move' | 'capture', Promise<AudioBuffer | null>>> = {};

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

async function loadSoundBuffer(ctx: AudioContext, key: 'move' | 'capture'): Promise<AudioBuffer | null> {
	if (decodedBuffers[key]) return decodedBuffers[key] ?? null;
	if (bufferLoads[key]) return bufferLoads[key] ?? null;

	const url = key === 'capture' ? '/sounds/capture.mp3' : '/sounds/move.mp3';
	const promise = fetch(url)
		.then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error('audio fetch failed'))))
		.then((arr) => ctx.decodeAudioData(arr))
		.then((buf) => {
			decodedBuffers[key] = buf;
			return buf;
		})
		.catch(() => null);

	bufferLoads[key] = promise;
	return promise;
}

function playBufferAt(
	ctx: AudioContext,
	buffer: AudioBuffer,
	startOffsetSec: number,
	gainLevel: number,
	playbackRate = 1
): void {
	const t0 = ctx.currentTime + startOffsetSec;
	const source = ctx.createBufferSource();
	source.buffer = buffer;
	source.playbackRate.setValueAtTime(playbackRate, t0);

	const gain = ctx.createGain();
	gain.gain.setValueAtTime(gainLevel, t0);

	source.connect(gain);
	gain.connect(ctx.destination);
	source.start(t0);
}

function playFallbackWoodKnock(
	ctx: AudioContext,
	startOffsetSec: number,
	bodyHz: number,
	tapHz: number,
	gainPeak: number
): void {
	const sampleRate = ctx.sampleRate || 44100;
	const durationSec = 0.032;
	const frameCount = Math.max(1, Math.floor(sampleRate * durationSec));
	const buffer = ctx.createBuffer(1, frameCount, sampleRate);
	const data = buffer.getChannelData(0);

	for (let i = 0; i < frameCount; i += 1) {
		const t = i / sampleRate;
		const mallet = t < 0.002 ? Math.sin((t / 0.002) * Math.PI) * 0.45 : 0;
		const body = Math.sin(2 * Math.PI * bodyHz * t) * Math.exp(-t / 0.0075);
		const tap = Math.sin(2 * Math.PI * tapHz * t) * Math.exp(-t / 0.0038) * 0.55;
		data[i] = mallet + body + tap;
	}

	const t0 = ctx.currentTime + startOffsetSec;
	const source = ctx.createBufferSource();
	source.buffer = buffer;

	const lp = ctx.createBiquadFilter();
	lp.type = 'lowpass';
	lp.frequency.setValueAtTime(650, t0);
	lp.Q.setValueAtTime(0.7, t0);

	const gain = ctx.createGain();
	gain.gain.setValueAtTime(gainPeak, t0);

	source.connect(lp);
	lp.connect(gain);
	gain.connect(ctx.destination);
	source.start(t0);
	source.stop(t0 + durationSec + 0.004);
}

export function playMoveSound(kind: MoveSoundKind): void {
	const ctx = getAudioContext();
	if (!ctx) return;

	try {
		const key: 'move' | 'capture' = kind === 'capture' || kind === 'check' ? 'capture' : 'move';
		const cached = decodedBuffers[key];
		if (cached) {
			if (kind === 'castle') {
				playBufferAt(ctx, cached, 0, 0.85);
				playBufferAt(ctx, cached, 0.072, 0.9);
			} else if (kind === 'check') {
				playBufferAt(ctx, cached, 0, 0.95, 1.08);
			} else {
				playBufferAt(ctx, cached, 0, 0.9);
			}
			return;
		}

		void loadSoundBuffer(ctx, key).then((loaded) => {
			if (loaded) {
				if (kind === 'castle') {
					playBufferAt(ctx, loaded, 0, 0.85);
					playBufferAt(ctx, loaded, 0.072, 0.9);
				} else if (kind === 'check') {
					playBufferAt(ctx, loaded, 0, 0.95, 1.08);
				} else {
					playBufferAt(ctx, loaded, 0, 0.9);
				}
				return;
			}
			if (kind === 'move') {
				playFallbackWoodKnock(ctx, 0, 175, 440, 0.52);
			} else if (kind === 'capture') {
				playFallbackWoodKnock(ctx, 0, 195, 490, 0.62);
			} else if (kind === 'castle') {
				playFallbackWoodKnock(ctx, 0, 170, 425, 0.48);
				playFallbackWoodKnock(ctx, 0.068, 185, 455, 0.52);
			} else {
				playFallbackWoodKnock(ctx, 0, 210, 520, 0.64);
			}
		});
	} catch {
		// Ignore browser audio policy errors
	}
}
