import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { isLegalChessJsFen } from '$lib/chess/fen';
import { normalizeMastersResponse, type MastersResponse } from '$lib/chess/mastersClient';
import { checkLiveRoomToolAccess } from '$lib/server/rooms/livePermissions';

const ALLOWED_RATINGS = new Set(['1000', '1200', '1400', '1600', '1800', '2000', '2200', '2500']);
const ALLOWED_SPEEDS = new Set(['ultraBullet', 'bullet', 'blitz', 'rapid', 'classical', 'correspondence']);

export const GET: RequestHandler = async ({ url, request, locals, platform }) => {
	const fen = url.searchParams.get('fen')?.trim() ?? '';
	if (!fen || !isLegalChessJsFen(fen)) {
		return json({
			status: 'illegal_fen',
			white: 0,
			draws: 0,
			black: 0,
			moves: [],
			topGames: [],
			error: 'Position must have valid kings and legal turn state for openings lookup.'
		} satisfies MastersResponse);
	}

	const classroomCode = url.searchParams.get('classroomCode');
	const access = await checkLiveRoomToolAccess(platform, locals, classroomCode, 'openings');
	if (!access.allowed) {
		return json({ message: access.message ?? 'Forbidden' }, { status: access.status ?? 403 });
	}

	const db = url.searchParams.get('db') === 'lichess' ? 'lichess' : 'masters';
	const lichessUrl = new URL(`https://explorer.lichess.ovh/${db}`);
	lichessUrl.searchParams.set('fen', fen);

	const since = url.searchParams.get('since')?.trim() ?? '';
	const until = url.searchParams.get('until')?.trim() ?? '';
	if (/^\d{4}(-\d{2})?$/.test(since)) lichessUrl.searchParams.set('since', since);
	if (/^\d{4}(-\d{2})?$/.test(until)) lichessUrl.searchParams.set('until', until);

	if (db === 'lichess') {
		const ratings = (url.searchParams.get('ratings') ?? '')
			.split(',')
			.map((s) => s.trim())
			.filter((s) => ALLOWED_RATINGS.has(s));
		const speeds = (url.searchParams.get('speeds') ?? '')
			.split(',')
			.map((s) => s.trim())
			.filter((s) => ALLOWED_SPEEDS.has(s));
		if (ratings.length > 0) lichessUrl.searchParams.set('ratings', ratings.join(','));
		if (speeds.length > 0) lichessUrl.searchParams.set('speeds', speeds.join(','));
	}

	const token =
		request.headers.get('x-lichess-token')?.trim() ||
		platform?.env?.LICHESS_API_TOKEN?.trim() ||
		'';
	const headers: Record<string, string> = { Accept: 'application/json' };
	if (token) {
		headers.Authorization = `Bearer ${token}`;
	}

	try {
		const res = await fetch(lichessUrl.toString(), { headers });
		if (res.status === 401) {
			return json({
				status: 'auth_required',
				white: 0,
				draws: 0,
				black: 0,
				moves: [],
				topGames: [],
				error: 'Lichess Online explorer requires a Lichess API token (set in Filters).'
			} satisfies MastersResponse);
		}
		if (res.ok) {
			const normalized = normalizeMastersResponse(await res.json());
			if (normalized.status === 'ok') {
				return json(normalized);
			}
		}
	} catch {
		// Explorer unavailable
	}

	return json({
		status: 'unavailable',
		white: 0,
		draws: 0,
		black: 0,
		moves: [],
		topGames: [],
		error: 'Openings database is temporarily unavailable.'
	} satisfies MastersResponse);
};
