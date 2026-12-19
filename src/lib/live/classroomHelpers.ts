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
	fen: string
): OptimisticOverlay {
	const tree = createMoveTree(fen);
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
