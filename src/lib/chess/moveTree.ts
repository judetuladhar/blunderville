import { Chess, type Move } from 'chess.js';
import {
	STARTING_FEN,
	type BoardAnnotations,
	type ChessNode,
	type EvalGlyph,
	type MoveGlyph,
	type MoveTreeState,
	type NicheGlyph,
	type PromotionPiece
} from './types';

export interface LegalDestination {
	to: string;
	isCapture: boolean;
	isPromotion: boolean;
}

function createNodeId(): string {
	if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
		return `n_${crypto.randomUUID().slice(0, 8)}`;
	}
	return `n_${Math.random().toString(36).slice(2, 10)}`;
}

export function createMoveTree(
	rootFen = STARTING_FEN,
	initialLastMoveUci: string | null = null
): MoveTreeState {
	const rootId = 'root';
	return {
		version: 1,
		rootId,
		activeNodeId: rootId,
		nodes: {
			[rootId]: {
				id: rootId,
				parentId: null,
				san: null,
				uci: initialLastMoveUci,
				fen: rootFen,
				ply: 0,
				childrenIds: []
			}
		}
	};
}

export function getActiveNode(tree: MoveTreeState): ChessNode {
	return tree.nodes[tree.activeNodeId] ?? tree.nodes[tree.rootId];
}

export function getLastMoveSquares(tree: MoveTreeState): { from: string; to: string } | null {
	const active = getActiveNode(tree);
	if (!active.uci || active.uci.length < 4) {
		return null;
	}
	return {
		from: active.uci.slice(0, 2),
		to: active.uci.slice(2, 4)
	};
}

export function getLegalDestinations(fen: string, fromSquare: string): LegalDestination[] {
	try {
		const chess = new Chess(fen);
		const moves = chess.moves({
			square: fromSquare as Move['from'],
			verbose: true
		});
		const byDest = new Map<string, LegalDestination>();
		for (const m of moves) {
			const existing = byDest.get(m.to);
			const isCapture = Boolean(m.captured);
			const isPromotion = m.isPromotion();
			if (!existing) {
				byDest.set(m.to, { to: m.to, isCapture, isPromotion });
			} else if (isPromotion) {
				existing.isPromotion = true;
			}
		}
		return Array.from(byDest.values());
	} catch {
		return [];
	}
}

export function needsPromotion(fen: string, from: string, to: string): boolean {
	try {
		const chess = new Chess(fen);
		const moves = chess.moves({
			square: from as Move['from'],
			verbose: true
		});
		return moves.some((m) => m.to === to && m.isPromotion());
	} catch {
		return false;
	}
}

export function playMoveOnTree(
	tree: MoveTreeState,
	from: string,
	to: string,
	promotion?: PromotionPiece
): { tree: MoveTreeState; node: ChessNode } | null {
	const parent = getActiveNode(tree);
	try {
		const chess = new Chess(parent.fen);
		const move = chess.move({ from, to, promotion });
		if (!move) {
			return null;
		}

		const uci = `${move.from}${move.to}${move.promotion ?? ''}`;
		const existingChildId = parent.childrenIds.find((id) => tree.nodes[id]?.uci === uci);
		if (existingChildId) {
			const existingNode = tree.nodes[existingChildId];
			return {
				tree: { ...tree, activeNodeId: existingNode.id },
				node: existingNode
			};
		}

		const nodeId = createNodeId();
		const newNode: ChessNode = {
			id: nodeId,
			parentId: parent.id,
			san: move.san,
			uci,
			fen: chess.fen(),
			ply: parent.ply + 1,
			childrenIds: []
		};

		return {
			tree: {
				...tree,
				activeNodeId: nodeId,
				nodes: {
					...tree.nodes,
					[parent.id]: {
						...parent,
						childrenIds: [...parent.childrenIds, nodeId]
					},
					[nodeId]: newNode
				}
			},
			node: newNode
		};
	} catch {
		return null;
	}
}

export function selectNode(tree: MoveTreeState, nodeId: string): MoveTreeState {
	if (!tree.nodes[nodeId]) {
		return tree;
	}
	return { ...tree, activeNodeId: nodeId };
}

export function stepBackward(tree: MoveTreeState): MoveTreeState {
	const active = getActiveNode(tree);
	if (!active.parentId) {
		return tree;
	}
	return { ...tree, activeNodeId: active.parentId };
}

export function stepForwardMainline(tree: MoveTreeState): MoveTreeState {
	const active = getActiveNode(tree);
	const nextId = active.childrenIds[0];
	if (!nextId || !tree.nodes[nextId]) {
		return tree;
	}
	return { ...tree, activeNodeId: nextId };
}

export function stepToStart(tree: MoveTreeState): MoveTreeState {
	return { ...tree, activeNodeId: tree.rootId };
}

export function stepToEnd(tree: MoveTreeState): MoveTreeState {
	let cursor = getActiveNode(tree);
	while (cursor.childrenIds[0] && tree.nodes[cursor.childrenIds[0]]) {
		cursor = tree.nodes[cursor.childrenIds[0]];
	}
	return { ...tree, activeNodeId: cursor.id };
}

export function setNodeGlyph(
	tree: MoveTreeState,
	nodeId: string,
	glyph: MoveGlyph | undefined
): MoveTreeState {
	const node = tree.nodes[nodeId];
	if (!node || nodeId === tree.rootId) {
		return tree;
	}
	const updated: ChessNode = { ...node };
	if (glyph) {
		updated.glyph = glyph;
	} else {
		delete updated.glyph;
	}
	return {
		...tree,
		nodes: { ...tree.nodes, [nodeId]: updated }
	};
}

export function setNodeComment(
	tree: MoveTreeState,
	nodeId: string,
	comment: string
): MoveTreeState {
	const node = tree.nodes[nodeId];
	if (!node) {
		return tree;
	}
	const trimmed = comment.trim();
	const updated: ChessNode = { ...node };
	if (trimmed) {
		updated.comment = trimmed;
	} else {
		delete updated.comment;
	}
	return {
		...tree,
		nodes: { ...tree.nodes, [nodeId]: updated }
	};
}

export function setNodeEvalGlyph(
	tree: MoveTreeState,
	nodeId: string,
	evalGlyph: EvalGlyph | undefined
): MoveTreeState {
	const node = tree.nodes[nodeId];
	if (!node || nodeId === tree.rootId) {
		return tree;
	}
	const updated: ChessNode = { ...node };
	if (evalGlyph) {
		updated.evalGlyph = evalGlyph;
	} else {
		delete updated.evalGlyph;
	}
	return {
		...tree,
		nodes: { ...tree.nodes, [nodeId]: updated }
	};
}

export function setNodeNicheGlyph(
	tree: MoveTreeState,
	nodeId: string,
	nicheGlyph: NicheGlyph | undefined
): MoveTreeState {
	const node = tree.nodes[nodeId];
	if (!node || nodeId === tree.rootId) {
		return tree;
	}
	const updated: ChessNode = { ...node };
	if (nicheGlyph) {
		updated.nicheGlyph = nicheGlyph;
	} else {
		delete updated.nicheGlyph;
	}
	return {
		...tree,
		nodes: { ...tree.nodes, [nodeId]: updated }
	};
}

export function setNodeCommentLabel(
	tree: MoveTreeState,
	nodeId: string,
	label: string
): MoveTreeState {
	const node = tree.nodes[nodeId];
	if (!node) {
		return tree;
	}
	const trimmed = label.trim().slice(0, 64);
	const updated: ChessNode = { ...node };
	if (trimmed) {
		updated.commentLabel = trimmed;
	} else {
		delete updated.commentLabel;
	}
	return {
		...tree,
		nodes: { ...tree.nodes, [nodeId]: updated }
	};
}

export function setNodeAnnotations(
	tree: MoveTreeState,
	nodeId: string,
	annotations: BoardAnnotations
): MoveTreeState {
	const node = tree.nodes[nodeId];
	if (!node) {
		return tree;
	}
	const updated: ChessNode = { ...node };
	if (annotations.arrows.length > 0 || annotations.highlights.length > 0) {
		updated.annotations = annotations;
	} else {
		delete updated.annotations;
	}
	return {
		...tree,
		nodes: { ...tree.nodes, [nodeId]: updated }
	};
}

export function promoteVariation(tree: MoveTreeState, nodeId: string): MoveTreeState {
	const node = tree.nodes[nodeId];
	if (!node || !node.parentId) {
		return tree;
	}
	const parent = tree.nodes[node.parentId];
	if (!parent || parent.childrenIds[0] === nodeId) {
		return tree;
	}
	const reordered = [nodeId, ...parent.childrenIds.filter((id) => id !== nodeId)];
	return {
		...tree,
		nodes: {
			...tree.nodes,
			[parent.id]: { ...parent, childrenIds: reordered }
		}
	};
}

export function deleteNodeBranch(tree: MoveTreeState, nodeId: string): MoveTreeState {
	const node = tree.nodes[nodeId];
	if (!node || !node.parentId) {
		return tree;
	}
	const parent = tree.nodes[node.parentId];
	if (!parent) {
		return tree;
	}

	const toDelete = new Set<string>();
	const stack = [nodeId];
	while (stack.length > 0) {
		const id = stack.pop()!;
		if (toDelete.has(id)) continue;
		toDelete.add(id);
		const current = tree.nodes[id];
		if (current) {
			for (const childId of current.childrenIds) {
				stack.push(childId);
			}
		}
	}

	const nextNodes: Record<string, ChessNode> = {};
	for (const [id, item] of Object.entries(tree.nodes)) {
		if (!toDelete.has(id)) {
			nextNodes[id] = item;
		}
	}

	nextNodes[parent.id] = {
		...parent,
		childrenIds: parent.childrenIds.filter((id) => id !== nodeId)
	};

	const nextActive = toDelete.has(tree.activeNodeId) ? parent.id : tree.activeNodeId;
	return {
		...tree,
		activeNodeId: nextActive,
		nodes: nextNodes
	};
}

/**
 * Strips all strict descendant moves/variations after `tree.activeNodeId`
 * so students in `played_only` or "Hide Future" mode cannot see upcoming moves.
 */
export function pruneMoveTreeAfterActive(tree: MoveTreeState): {
	tree: MoveTreeState;
	hiddenFutureCount: number;
} {
	const active = getActiveNode(tree);
	const hiddenIds = new Set<string>();
	const stack = [...active.childrenIds];
	while (stack.length > 0) {
		const id = stack.pop()!;
		if (hiddenIds.has(id)) continue;
		hiddenIds.add(id);
		const current = tree.nodes[id];
		if (current) {
			for (const childId of current.childrenIds) {
				stack.push(childId);
			}
		}
	}

	if (hiddenIds.size === 0) {
		return { tree, hiddenFutureCount: 0 };
	}

	const nextNodes: Record<string, ChessNode> = {};
	for (const [id, item] of Object.entries(tree.nodes)) {
		if (!hiddenIds.has(id)) {
			nextNodes[id] = id === active.id ? { ...item, childrenIds: [] } : item;
		}
	}

	return {
		tree: {
			...tree,
			nodes: nextNodes
		},
		hiddenFutureCount: hiddenIds.size
	};
}

export function getClocksAtNode(
	tree: MoveTreeState,
	nodeId: string
): { whiteClock?: string; blackClock?: string } {
	let whiteClock: string | undefined;
	let blackClock: string | undefined;
	let cursor: ChessNode | undefined = tree.nodes[nodeId];

	while (cursor && (!whiteClock || !blackClock)) {
		if (cursor.clock && cursor.ply > 0) {
			if (cursor.ply % 2 === 1 && !whiteClock) whiteClock = cursor.clock;
			else if (cursor.ply % 2 === 0 && !blackClock) blackClock = cursor.clock;
		}
		cursor = cursor.parentId ? tree.nodes[cursor.parentId] : undefined;
	}

	return { whiteClock, blackClock };
}
