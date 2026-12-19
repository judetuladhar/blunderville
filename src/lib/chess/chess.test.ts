import { describe, expect, it } from 'vitest';
import {
	isEditableEventTarget,
	pointToSquare,
	resolveArrowColor,
	toggleArrow,
	toggleHighlight
} from './boardGeometry';
import {
	clearBoardFen,
	findCheckedKingSquare,
	isLegalChessJsFen,
	isValidBoardFen,
	movePieceFreeEdit,
	placePieceOnFen,
	removePieceFromFen,
	setFenTurn
} from './fen';
import {
	createMoveTree,
	deleteNodeBranch,
	getActiveNode,
	getLegalDestinations,
	needsPromotion,
	playMoveOnTree,
	promoteVariation,
	selectNode,
	setNodeAnnotations,
	setNodeComment,
	setNodeGlyph,
	stepBackward,
	stepForwardMainline,
	stepToEnd,
	stepToStart
} from './moveTree';
import { exportPgn, importPgn } from './pgn';
import { EMPTY_ANNOTATIONS } from './types';

describe('Chess Domain Engine (moveTree, pgn, fen, boardGeometry)', () => {
	it('builds n-ary variations, reuses existing moves, promotes, and deletes branches', () => {
		let tree = createMoveTree();

		const e4 = playMoveOnTree(tree, 'e2', 'e4')!;
		tree = e4.tree;
		const e5 = playMoveOnTree(tree, 'e7', 'e5')!;
		tree = e5.tree;

		// Step back to 1.e4 and play Sicilian 1...c5 as a sub-variation
		tree = stepBackward(tree);
		expect(tree.activeNodeId).toBe(e4.node.id);
		const c5 = playMoveOnTree(tree, 'c7', 'c5')!;
		tree = c5.tree;

		expect(tree.nodes[e4.node.id].childrenIds).toEqual([e5.node.id, c5.node.id]);

		// Replaying 1.e4 -> 1...e5 reuses e5 node instead of duplicating
		tree = selectNode(tree, e4.node.id);
		const e5Again = playMoveOnTree(tree, 'e7', 'e5')!;
		expect(e5Again.node.id).toBe(e5.node.id);

		// Promote 1...c5 to mainline
		tree = promoteVariation(tree, c5.node.id);
		expect(tree.nodes[e4.node.id].childrenIds).toEqual([c5.node.id, e5.node.id]);

		// Delete 1...e5 branch while active on it resets activeNodeId to parent (1.e4)
		tree = selectNode(tree, e5.node.id);
		tree = deleteNodeBranch(tree, e5.node.id);
		expect(tree.nodes[e5.node.id]).toBeUndefined();
		expect(tree.activeNodeId).toBe(e4.node.id);

		// Navigation helpers
		tree = stepForwardMainline(tree);
		expect(tree.activeNodeId).toBe(c5.node.id);
		tree = stepToStart(tree);
		expect(tree.activeNodeId).toBe(tree.rootId);
		tree = stepToEnd(tree);
		expect(tree.activeNodeId).toBe(c5.node.id);
	});

	it('handles underpromotions, castling, en passant, and check detection', () => {
		const promoFen = '8/P7/1k6/8/8/8/8/4K3 w - - 0 1';
		expect(needsPromotion(promoFen, 'a7', 'a8')).toBe(true);
		expect(needsPromotion(promoFen, 'e1', 'e2')).toBe(false);

		const promoTree = createMoveTree(promoFen);
		const knightPromo = playMoveOnTree(promoTree, 'a7', 'a8', 'n')!;
		expect(knightPromo.node.san).toBe('a8=N+');
		expect(findCheckedKingSquare(knightPromo.node.fen)).toBe('b6');

		// Castling
		const castleFen = 'r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1';
		const castleTree = createMoveTree(castleFen);
		expect(getLegalDestinations(castleFen, 'e1').some((d) => d.to === 'g1')).toBe(true);
		const castled = playMoveOnTree(castleTree, 'e1', 'g1')!;
		expect(castled.node.san).toBe('O-O');

		// En passant
		const epFen = '4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1';
		const epTree = createMoveTree(epFen);
		const epMove = playMoveOnTree(epTree, 'e5', 'd6')!;
		expect(epMove.node.san).toBe('exd6');
	});

	it('round-trips PGN with custom FEN, nested RAV variations, comments, and glyphs', () => {
		const pgn = `[FEN "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1"]

1... e5 $1 {Solid central reply} (1... c5 $5 {Sicilian sharp fight} 2. Nf3) 2. Nf3 Nc6 *`;

		const imported = importPgn(pgn);
		const root = imported.nodes[imported.rootId];
		expect(root.fen).toBe('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1');

		const e5Node = imported.nodes[root.childrenIds[0]];
		const c5Node = imported.nodes[root.childrenIds[1]];
		expect(e5Node.san).toBe('e5');
		expect(e5Node.glyph).toBe('!');
		expect(e5Node.comment).toBe('Solid central reply');
		expect(c5Node.san).toBe('c5');
		expect(c5Node.glyph).toBe('!?');
		expect(imported.nodes[c5Node.childrenIds[0]].san).toBe('Nf3');

		const exported = exportPgn(imported);
		expect(exported).toContain('[SetUp "1"]');
		expect(exported).toContain('[FEN "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1"]');
		expect(exported).toContain('{Solid central reply}');
		expect(exported).toContain('(1... c5 $5 {Sicilian sharp fight} 2. Nf3)');

		const reimported = importPgn(exported);
		expect(reimported.nodes[reimported.rootId].childrenIds).toHaveLength(2);
	});

	it('validates and mutates free-edit FENs including kingless teaching drills', () => {
		const empty = clearBoardFen('w');
		expect(isValidBoardFen(empty)).toBe(true);
		expect(isLegalChessJsFen(empty)).toBe(false);
		expect(getLegalDestinations(empty, 'e4')).toEqual([]);

		let fen = placePieceOnFen(empty, 'e4', { color: 'w', type: 'n' });
		expect(fen.startsWith('8/8/8/8/4N3/8/8/8 w')).toBe(true);

		fen = movePieceFreeEdit(fen, 'e4', 'f6');
		expect(fen.startsWith('8/8/5N2/8/8/8/8/8 w')).toBe(true);

		fen = setFenTurn(fen, 'b');
		expect(fen).toContain(' b ');

		fen = removePieceFromFen(fen, 'f6');
		expect(fen.startsWith('8/8/8/8/8/8/8/8 b')).toBe(true);
		expect(isValidBoardFen('invalid/fen')).toBe(false);
	});

	it('handles Lichess-style arrow/highlight toggling, geometry, and input focus guards', () => {
		expect(resolveArrowColor({ shiftKey: false, ctrlKey: false, metaKey: false })).toBe('green');
		expect(resolveArrowColor({ shiftKey: true, ctrlKey: false, metaKey: false })).toBe('red');
		expect(resolveArrowColor({ shiftKey: false, ctrlKey: true, metaKey: false })).toBe('blue');
		expect(resolveArrowColor({ shiftKey: true, ctrlKey: false, metaKey: true })).toBe('yellow');

		let ann = toggleArrow(EMPTY_ANNOTATIONS, 'e2', 'e4', 'green');
		expect(ann.arrows).toHaveLength(1);
		// Same arrow + same color toggles off
		ann = toggleArrow(ann, 'e2', 'e4', 'green');
		expect(ann.arrows).toHaveLength(0);

		ann = toggleHighlight(ann, 'd4', 'red');
		expect(ann.highlights).toHaveLength(1);
		ann = toggleHighlight(ann, 'd4', 'red');
		expect(ann.highlights).toHaveLength(0);

		const tree = setNodeAnnotations(createMoveTree(), 'root', toggleArrow(EMPTY_ANNOTATIONS, 'e2', 'e4', 'blue'));
		expect(getActiveNode(tree).annotations?.arrows).toHaveLength(1);

		const rect = { left: 0, top: 0, width: 800, height: 800 } as DOMRect;
		expect(pointToSquare(50, 750, rect, 'w')).toBe('a1');
		expect(pointToSquare(50, 750, rect, 'b')).toBe('h8');

		expect(isEditableEventTarget({ tagName: 'TEXTAREA' } as unknown as EventTarget)).toBe(true);
		expect(isEditableEventTarget({ tagName: 'INPUT' } as unknown as EventTarget)).toBe(true);
		expect(isEditableEventTarget({ tagName: 'BUTTON' } as unknown as EventTarget)).toBe(false);
	});
});
