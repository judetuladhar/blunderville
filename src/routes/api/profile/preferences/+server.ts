import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { execute, getDb, nowIso } from '$lib/server/db/client';
import { clampBoardSize, type ThemePrefs } from '$lib/types/db';

const ANIM = new Set(['glide', 'instant']);
const NOTATION = new Set(['letter', 'figurine']);
const BOARD = new Set(['paper', 'brown', 'green', 'slate']);
const PIECE = new Set(['cburnett', 'merida', 'alpha']);
const BG = new Set(['warm', 'slate', 'studio']);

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
		...(body.pieceSet && PIECE.has(body.pieceSet) ? { pieceSet: body.pieceSet } : {}),
		...(body.bgMood && BG.has(body.bgMood) ? { bgMood: body.bgMood } : {}),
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
