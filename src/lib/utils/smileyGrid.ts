export interface SmileyPoint {
	id: string;
	leftPct: number;
	topPct: number;
	rotateDeg: number;
	sizeRem: number;
}

const SIZES_REM = [1.15, 1.35, 1.55, 1.75] as const;

function clamp(val: number, min: number, max: number): number {
	return Math.min(max, Math.max(min, val));
}

function cellHash(row: number, col: number, salt: number): number {
	let h = (row * 73856093) ^ (col * 19349663) ^ (salt * 83492791);
	h = ((h >>> 16) ^ h) * 0x45d9f3b;
	h = ((h >>> 16) ^ h) * 0x45d9f3b;
	h = (h >>> 16) ^ h;
	return h >>> 0;
}

export function generateSmileyGrid(rows = 6, cols = 8): SmileyPoint[] {
	const points: SmileyPoint[] = [];
	const cellWidth = 100 / cols;
	const cellHeight = 100 / rows;

	for (let r = 0; r < rows; r += 1) {
		for (let c = 0; c < cols; c += 1) {
			const h1 = cellHash(r, c, 1);
			const h2 = cellHash(r, c, 2);
			const h3 = cellHash(r, c, 3);
			const h4 = cellHash(r, c, 4);

			const jitterX = ((h1 % 641) / 640 - 0.5) * 6.4;
			const jitterY = ((h2 % 841) / 840 - 0.5) * 8.4;

			const leftPct = Number(clamp((c + 0.5) * cellWidth + jitterX, 3, 97).toFixed(2));
			const topPct = Number(clamp((r + 0.5) * cellHeight + jitterY, 4, 96).toFixed(2));
			const rotateDeg = (h3 % 49) - 24;
			const sizeRem = SIZES_REM[h4 % SIZES_REM.length];

			points.push({
				id: `s_${r}_${c}`,
				leftPct,
				topPct,
				rotateDeg,
				sizeRem
			});
		}
	}

	return points;
}
