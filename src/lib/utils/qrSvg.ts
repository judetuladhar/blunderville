/**
 * Dependency-free ISO/IEC 18004 Byte-mode QR Code SVG generator (EC Level L, Versions 1-6).
 * Includes mandatory 4-module quiet zone and explicit light background for dark-mode scannability.
 */

interface QrVersionSpec {
	version: number;
	maxBytes: number;
	totalCodewords: number;
	ecPerBlock: number;
	blocks: number;
	alignmentCenters: number[];
}

const VERSION_SPECS: QrVersionSpec[] = [
	{ version: 1, maxBytes: 17, totalCodewords: 26, ecPerBlock: 7, blocks: 1, alignmentCenters: [] },
	{ version: 2, maxBytes: 32, totalCodewords: 44, ecPerBlock: 10, blocks: 1, alignmentCenters: [6, 18] },
	{ version: 3, maxBytes: 53, totalCodewords: 70, ecPerBlock: 15, blocks: 1, alignmentCenters: [6, 22] },
	{ version: 4, maxBytes: 78, totalCodewords: 100, ecPerBlock: 20, blocks: 1, alignmentCenters: [6, 26] },
	{ version: 5, maxBytes: 106, totalCodewords: 134, ecPerBlock: 26, blocks: 1, alignmentCenters: [6, 30] },
	{ version: 6, maxBytes: 134, totalCodewords: 172, ecPerBlock: 18, blocks: 2, alignmentCenters: [6, 34] }
];

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
{
	let x = 1;
	for (let i = 0; i < 255; i += 1) {
		GF_EXP[i] = x;
		GF_LOG[x] = i;
		x <<= 1;
		if (x & 0x100) x ^= 0x11d;
	}
	for (let i = 255; i < 512; i += 1) GF_EXP[i] = GF_EXP[i - 255];
}

function gfMul(a: number, b: number): number {
	if (a === 0 || b === 0) return 0;
	return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function rsGeneratorPoly(degree: number): number[] {
	let poly = [1];
	for (let i = 0; i < degree; i += 1) {
		const next = new Array<number>(poly.length + 1).fill(0);
		const factor = GF_EXP[i];
		for (let j = 0; j < poly.length; j += 1) {
			next[j] ^= poly[j];
			next[j + 1] ^= gfMul(poly[j], factor);
		}
		poly = next;
	}
	return poly;
}

function rsEncode(data: number[], ecLen: number): number[] {
	const gen = rsGeneratorPoly(ecLen);
	const buf = [...data, ...new Array<number>(ecLen).fill(0)];
	for (let i = 0; i < data.length; i += 1) {
		const coef = buf[i];
		if (coef !== 0) {
			for (let j = 1; j < gen.length; j += 1) {
				buf[i + j] ^= gfMul(gen[j], coef);
			}
		}
	}
	return buf.slice(data.length);
}

function encodeCodewords(bytes: Uint8Array, spec: QrVersionSpec): number[] {
	const totalDataCodewords = spec.totalCodewords - spec.ecPerBlock * spec.blocks;
	const bits: number[] = [];
	const pushBits = (val: number, len: number) => {
		for (let i = len - 1; i >= 0; i -= 1) bits.push((val >> i) & 1);
	};

	pushBits(0b0100, 4); // Byte mode
	pushBits(bytes.length, 8);
	for (const b of bytes) pushBits(b, 8);

	const maxBits = totalDataCodewords * 8;
	const termLen = Math.min(4, maxBits - bits.length);
	for (let i = 0; i < termLen; i += 1) bits.push(0);
	while (bits.length % 8 !== 0) bits.push(0);

	const dataCodewords: number[] = [];
	for (let i = 0; i < bits.length; i += 8) {
		let byte = 0;
		for (let j = 0; j < 8; j += 1) byte = (byte << 1) | bits[i + j];
		dataCodewords.push(byte);
	}
	const padBytes = [0xec, 0x11];
	for (let p = 0; dataCodewords.length < totalDataCodewords; p += 1) {
		dataCodewords.push(padBytes[p % 2]);
	}

	if (spec.blocks === 1) {
		return [...dataCodewords, ...rsEncode(dataCodewords, spec.ecPerBlock)];
	}

	const blockSize = Math.floor(totalDataCodewords / spec.blocks);
	const dataBlocks: number[][] = [];
	const ecBlocks: number[][] = [];
	for (let b = 0; b < spec.blocks; b += 1) {
		const slice = dataCodewords.slice(b * blockSize, (b + 1) * blockSize);
		dataBlocks.push(slice);
		ecBlocks.push(rsEncode(slice, spec.ecPerBlock));
	}
	const out: number[] = [];
	for (let i = 0; i < blockSize; i += 1) {
		for (const blk of dataBlocks) out.push(blk[i]);
	}
	for (let i = 0; i < spec.ecPerBlock; i += 1) {
		for (const ec of ecBlocks) out.push(ec[i]);
	}
	return out;
}

function buildMatrix(spec: QrVersionSpec, codewords: number[]): boolean[][] {
	const size = spec.version * 4 + 17;
	const matrix: boolean[][] = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
	const isFunction: boolean[][] = Array.from({ length: size }, () =>
		Array<boolean>(size).fill(false)
	);

	const setFn = (r: number, c: number, dark: boolean) => {
		if (r < 0 || c < 0 || r >= size || c >= size) return;
		matrix[r][c] = dark;
		isFunction[r][c] = true;
	};

	const drawFinder = (top: number, left: number) => {
		for (let dr = -1; dr <= 7; dr += 1) {
			for (let dc = -1; dc <= 7; dc += 1) {
				const r = top + dr;
				const c = left + dc;
				if (r < 0 || c < 0 || r >= size || c >= size) continue;
				const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
				const onBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
				const inCore = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
				setFn(r, c, inOuter && (onBorder || inCore));
			}
		}
	};

	drawFinder(0, 0);
	drawFinder(0, size - 7);
	drawFinder(size - 7, 0);

	for (const r of spec.alignmentCenters) {
		for (const c of spec.alignmentCenters) {
			if (isFunction[r][c]) continue;
			for (let dr = -2; dr <= 2; dr += 1) {
				for (let dc = -2; dc <= 2; dc += 1) {
					const dark = Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0);
					setFn(r + dr, c + dc, dark);
				}
			}
		}
	}

	for (let i = 8; i < size - 8; i += 1) {
		setFn(6, i, i % 2 === 0);
		setFn(i, 6, i % 2 === 0);
	}
	setFn(4 * spec.version + 9, 8, true);

	// Reserve format info modules
	for (let i = 0; i < 9; i += 1) {
		if (!isFunction[8][i]) isFunction[8][i] = true;
		if (!isFunction[i][8]) isFunction[i][8] = true;
	}
	for (let i = size - 8; i < size; i += 1) {
		isFunction[8][i] = true;
		isFunction[i][8] = true;
	}

	// Place data + EC bits (Mask 0: (r + c) % 2 === 0)
	let bitIdx = 0;
	const totalBits = codewords.length * 8;
	let upward = true;
	for (let right = size - 1; right >= 1; right -= 2) {
		if (right === 6) right = 5;
		for (let step = 0; step < size; step += 1) {
			const r = upward ? size - 1 - step : step;
			for (let offset = 0; offset < 2; offset += 1) {
				const c = right - offset;
				if (isFunction[r][c]) continue;
				const rawBit =
					bitIdx < totalBits
						? ((codewords[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1) === 1
						: false;
				bitIdx += 1;
				matrix[r][c] = (r + c) % 2 === 0 ? !rawBit : rawBit;
			}
		}
		upward = !upward;
	}

	// Standard 15-bit BCH format string for EC Level L (01) + Mask 0 (000) = 0x77c4
	const FORMAT_BITS = 0x77c4;
	const fmtCoords1: Array<[number, number]> = [
		[8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
		[7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]
	];
	const fmtCoords2: Array<[number, number]> = [
		[size - 1, 8], [size - 2, 8], [size - 3, 8], [size - 4, 8],
		[size - 5, 8], [size - 6, 8], [size - 7, 8], [8, size - 8],
		[8, size - 7], [8, size - 6], [8, size - 5], [8, size - 4],
		[8, size - 3], [8, size - 2], [8, size - 1]
	];
	for (let i = 0; i < 15; i += 1) {
		const dark = ((FORMAT_BITS >> (14 - i)) & 1) === 1;
		const [r1, c1] = fmtCoords1[i];
		const [r2, c2] = fmtCoords2[i];
		matrix[r1][c1] = dark;
		matrix[r2][c2] = dark;
	}

	return matrix;
}

export function generateQrSvg(
	text: string,
	ariaLabel = 'Connect QR code'
): { version: number; size: number; quietZone: number; matrix: boolean[][]; svg: string } {
	const bytes = new TextEncoder().encode(text);
	const spec = VERSION_SPECS.find((v) => bytes.length <= v.maxBytes);
	if (!spec) {
		throw new Error('QR payload exceeds supported length (134 bytes).');
	}

	const codewords = encodeCodewords(bytes, spec);
	const matrix = buildMatrix(spec, codewords);
	const size = matrix.length;
	const quietZone = 4;
	const viewSize = size + quietZone * 2;

	const segments: string[] = [];
	for (let r = 0; r < size; r += 1) {
		for (let c = 0; c < size; c += 1) {
			if (matrix[r][c]) {
				segments.push(`M${c + quietZone} ${r + quietZone}h1v1h-1z`);
			}
		}
	}

	const safeLabel = ariaLabel.replace(/"/g, '&quot;');
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${viewSize} ${viewSize}" width="100%" height="100%" shape-rendering="crispEdges" role="img" aria-label="${safeLabel}"><rect width="${viewSize}" height="${viewSize}" fill="#ffffff"/><path fill="#18181b" d="${segments.join('')}"/></svg>`;

	return { version: spec.version, size, quietZone, matrix, svg };
}
