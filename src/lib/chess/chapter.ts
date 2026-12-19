import { isValidBoardFen } from './fen';
import { createMoveTree } from './moveTree';
import { EMPTY_ANNOTATIONS, STARTING_FEN, type MoveTreeState } from './types';

export function parseChapterMoveTree(
	moveTreeJson: string | null | undefined,
	startingFen: string,
	activeNodeId?: string | null
): MoveTreeState {
	const safeFen = isValidBoardFen(startingFen) ? startingFen : STARTING_FEN;
	if (!moveTreeJson || moveTreeJson.trim() === '' || moveTreeJson.trim() === '{}') {
		return createMoveTree(safeFen);
	}

	try {
		const parsed = JSON.parse(moveTreeJson) as Partial<MoveTreeState>;
		if (
			parsed.version !== 1 ||
			typeof parsed.rootId !== 'string' ||
			!parsed.nodes ||
			!parsed.nodes[parsed.rootId]
		) {
			return createMoveTree(safeFen);
		}

		const resolvedActive =
			activeNodeId && parsed.nodes[activeNodeId]
				? activeNodeId
				: parsed.activeNodeId && parsed.nodes[parsed.activeNodeId]
					? parsed.activeNodeId
					: parsed.rootId;

		return {
			version: 1,
			rootId: parsed.rootId,
			activeNodeId: resolvedActive,
			nodes: parsed.nodes
		};
	} catch {
		return createMoveTree(safeFen);
	}
}

export function serializeChapterState(tree: MoveTreeState): {
	startingFen: string;
	moveTreeJson: string;
	activeNodeId: string;
	annotationsJson: string;
} {
	const root = tree.nodes[tree.rootId];
	const active = tree.nodes[tree.activeNodeId] ?? root;
	return {
		startingFen: root?.fen ?? STARTING_FEN,
		moveTreeJson: JSON.stringify(tree),
		activeNodeId: active?.id ?? tree.rootId,
		annotationsJson: JSON.stringify(active?.annotations ?? EMPTY_ANNOTATIONS)
	};
}
