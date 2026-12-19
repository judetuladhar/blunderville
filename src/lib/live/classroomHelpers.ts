import { isEditableEventTarget } from '$lib/chess/boardGeometry';
import { createMoveTree, playMoveOnTree } from '$lib/chess/moveTree';
import type { MoveTreeState, PromotionPiece } from '$lib/chess/types';

export interface OptimisticOverlay {
	chapterId: string;
	tree: MoveTreeState;
	nodeId: string;
}

export function applyOptimisticMove(
	chapterId: string,
	baseTree: MoveTreeState,
	activeNodeId: string,
	from: string,
	to: string,
	promotion?: PromotionPiece
): OptimisticOverlay | null {
	const played = playMoveOnTree(
		{ ...baseTree, activeNodeId },
		from,
		to,
		promotion
	);
	if (!played) return null;
	return {
		chapterId,
		tree: played.tree,
		nodeId: played.node.id
	};
}

export function applyOptimisticFreeEditFen(
	chapterId: string,
	fen: string,
	lastMoveUci: string | null = null
): OptimisticOverlay {
	const tree = createMoveTree(fen, lastMoveUci);
	return {
		chapterId,
		tree,
		nodeId: tree.rootId
	};
}

export function handleClassroomShortcut(
	event: KeyboardEvent,
	actions: {
		onFlip: () => void;
		onBack: () => void;
		onForward: () => void;
		onStart: () => void;
		onEnd: () => void;
	}
): void {
	if (event.metaKey || event.ctrlKey || event.altKey || isEditableEventTarget(event.target)) {
		return;
	}
	if (event.key === 'f' || event.key === 'F') {
		actions.onFlip();
	} else if (event.key === 'ArrowLeft') {
		event.preventDefault();
		actions.onBack();
	} else if (event.key === 'ArrowRight') {
		event.preventDefault();
		actions.onForward();
	} else if (event.key === 'Home') {
		event.preventDefault();
		actions.onStart();
	} else if (event.key === 'End') {
		event.preventDefault();
		actions.onEnd();
	}
}

export async function cloneClassroomToStudiesApi(
	joinCode: string
): Promise<{ studyId?: string; error?: string }> {
	try {
		const res = await fetch(`/api/rooms/${encodeURIComponent(joinCode)}/clone`, {
			method: 'POST'
		});
		const payload = (await res.json()) as { studyId?: string; message?: string };
		if (!res.ok || !payload.studyId) {
			return { error: payload.message ?? 'Could not clone classroom.' };
		}
		return { studyId: payload.studyId };
	} catch {
		return { error: 'Network error while cloning classroom.' };
	}
}
