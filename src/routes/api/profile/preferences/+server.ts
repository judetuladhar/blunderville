import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { execute, getDb, nowIso } from '$lib/server/db/client';
import { clampBoardSize, isValidHexColor, type ThemePrefs } from '$lib/types/db';

const ANIM = new Set(['glide', 'instant']);
const NOTATION = new Set(['letter', 'figurine']);
const BOARD = new Set(['paper', 'brown', 'green', 'slate']);
const BOARD_TEX = new Set(['clean', 'wood', 'marble']);
const PIECE = new Set(['cburnett', 'merida', 'alpha']);
const BG = new Set(['warm', 'slate', 'studio']);
const BG_TEX = new Set(['paper', 'clean', 'wood', 'marble']);

export const PUT: RequestHandler = async ({ request, locals, platform }) => {
	if (!locals.user) {
		throw error(401, 'Authentication required.');
	}

	let body: Partial<ThemePrefs> = {};
	try {
		body = (await request.json()) as Partial<ThemePrefs>;
	} catch {
		throw error(400, 'Invalid JSON body.');
	}

	const merged: ThemePrefs = {
		...locals.user.themePrefs,
		...(body.moveAnimation && ANIM.has(body.moveAnimation) ? { moveAnimation: body.moveAnimation } : {}),
		...(body.notationStyle && NOTATION.has(body.notationStyle) ? { notationStyle: body.notationStyle } : {}),
		...(body.boardTheme && BOARD.has(body.boardTheme) ? { boardTheme: body.boardTheme } : {}),
		...(body.boardTexture && BOARD_TEX.has(body.boardTexture) ? { boardTexture: body.boardTexture } : {}),
		...(body.pieceSet && PIECE.has(body.pieceSet) ? { pieceSet: body.pieceSet } : {}),
		...(body.bgMood && BG.has(body.bgMood) ? { bgMood: body.bgMood } : {}),
		...(body.bgTexture && BG_TEX.has(body.bgTexture) ? { bgTexture: body.bgTexture } : {}),
		...(body.boardLightColor === '' || isValidHexColor(body.boardLightColor)
			? { boardLightColor: body.boardLightColor === '' ? '' : body.boardLightColor.trim().toLowerCase() }
			: {}),
		...(body.boardDarkColor === '' || isValidHexColor(body.boardDarkColor)
			? { boardDarkColor: body.boardDarkColor === '' ? '' : body.boardDarkColor.trim().toLowerCase() }
			: {}),
		...(body.bgColor === '' || isValidHexColor(body.bgColor)
			? { bgColor: body.bgColor === '' ? '' : body.bgColor.trim().toLowerCase() }
			: {}),
		...(typeof body.boardSize === 'number' && Number.isFinite(body.boardSize)
			? { boardSize: clampBoardSize(body.boardSize) }
			: {})
	};

	const db = getDb(platform);
	await execute(db, `UPDATE users SET theme_prefs_json = ?, updated_at = ? WHERE id = ?`, [
		JSON.stringify(merged),
		nowIso(),
		locals.user.id
	]);

	return json({ ok: true, themePrefs: merged });
};
