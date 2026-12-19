import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { isLegalChessJsFen } from '$lib/chess/fen';
import { normalizeMastersResponse, type MastersResponse } from '$lib/chess/mastersClient';
import { checkLiveRoomToolAccess } from '$lib/server/rooms/livePermissions';

export const GET: RequestHandler = async ({ url, locals, platform }) => {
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

	try {
		const lichessUrl = new URL('https://explorer.lichess.org/masters');
		lichessUrl.searchParams.set('fen', fen);
		const res = await fetch(lichessUrl.toString(), {
			headers: { Accept: 'application/json' }
		});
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
		error: 'Masters openings database is temporarily unavailable.'
	} satisfies MastersResponse);
};
