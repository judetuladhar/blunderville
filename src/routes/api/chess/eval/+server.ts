import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import {
	normalizeChessApiEval,
	normalizeLichessCloudEval,
	type EvalResponse
} from '$lib/chess/evalClient';
import { isLegalChessJsFen } from '$lib/chess/fen';
import { checkLiveRoomToolAccess } from '$lib/server/rooms/livePermissions';

export const POST: RequestHandler = async ({ request, locals, platform }) => {
	let body: { fen?: string; multiPv?: number; classroomCode?: string } = {};
	try {
		body = (await request.json()) as typeof body;
	} catch {
		return json({ status: 'unavailable', lines: [], error: 'Invalid JSON body.' }, { status: 400 });
	}

	const fen = typeof body.fen === 'string' ? body.fen.trim() : '';
	if (!fen || !isLegalChessJsFen(fen)) {
		return json({
			status: 'illegal_fen',
			lines: [],
			error: 'Position must have valid kings and legal turn state for engine evaluation.'
		} satisfies EvalResponse);
	}

	const access = await checkLiveRoomToolAccess(platform, locals, body.classroomCode, 'engine');
	if (!access.allowed) {
		return json({ message: access.message ?? 'Forbidden' }, { status: access.status ?? 403 });
	}

	const multiPv = Math.max(1, Math.min(5, Math.round(Number(body.multiPv ?? 3))));

	try {
		const lichessUrl = new URL('https://lichess.org/api/cloud-eval');
		lichessUrl.searchParams.set('fen', fen);
		lichessUrl.searchParams.set('multiPv', String(multiPv));

		const lichessRes = await fetch(lichessUrl.toString(), {
			headers: { Accept: 'application/json' }
		});
		if (lichessRes.ok) {
			const normalized = normalizeLichessCloudEval(await lichessRes.json());
			if (normalized.status === 'ok') {
				return json(normalized);
			}
		}
	} catch {
		// Fall through to chess-api.com
	}

	try {
		const fallbackRes = await fetch('https://chess-api.com/v1', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ fen, depth: 14 })
		});
		if (fallbackRes.ok) {
			const normalized = normalizeChessApiEval(await fallbackRes.json());
			if (normalized.status === 'ok') {
				return json(normalized);
			}
		}
	} catch {
		// Both providers failed
	}

	return json({
		status: 'unavailable',
		lines: [],
		error: 'Cloud evaluation is temporarily unavailable for this position.'
	} satisfies EvalResponse);
};
