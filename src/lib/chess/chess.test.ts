import { describe, expect, it } from 'vitest';
import {
	detectForwardGlide,
	isEditableEventTarget,
	pointToSquare,
	resolveArrowColor,
	toggleArrow,
	toggleHighlight
} from './boardGeometry';
import { formatSan, uciPvToSan } from './notation';
import { parsePgnFileToChapters } from './pgnBatch';
import { getPieceSvg, PIECE_SETS } from './pieces';
import { validatePositionForEngine } from './positionValidator';
import {
	clearBoardFen,
	deriveEnPassantFromLastMove,
	findCheckedKingSquare,
	isLegalChessJsFen,
	isValidBoardFen,
	movePieceFreeEdit,
	parseLastMoveInput,
	placePieceOnFen,
	removePieceFromFen,
	setFenTurn
} from './fen';
import {
	createMoveTree,
	deleteNodeBranch,
	getActiveNode,
	getLastMoveSquares,
	getLegalDestinations,
	needsPromotion,
	playMoveOnTree,
	promoteVariation,
	pruneMoveTreeAfterActive,
	selectNode,
	setNodeAnnotations,
	setNodeComment,
	setNodeGlyph,
	stepBackward,
	stepForwardMainline,
	stepToEnd,
	stepToStart
} from './moveTree';
import { exportPgn, formatClockDisplay, formatTimeControl, importPgn } from './pgn';
import { buildLessonMarkdownBundle } from './lessonExport';
import { classifyMoveSound } from './soundEffects';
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

import { EVAL_GLYPHS, getGlyphMeta, glyphToNag, MOVE_GLYPHS, NICHE_GLYPHS, parseNag } from './glyphs';
import {
	getValidEnPassantSquares,
	parseFenCastling,
	parseFenEnPassant,
	pawnsAndKingsFen,
	setFenCastling,
	setFenEnPassant
} from './fen';
import { setNodeCommentLabel, setNodeEvalGlyph, setNodeNicheGlyph } from './moveTree';

describe('Milestone 2.2.1: Rich NAGs, Labeled Comments & Advanced Free-Edit FEN', () => {
	it('covers all 20 glyphs with hover labels and bidirectional NAG mappings', () => {
		const all = [...MOVE_GLYPHS, ...EVAL_GLYPHS, ...NICHE_GLYPHS];
		expect(all).toHaveLength(20);
		for (const item of all) {
			expect(item.label.length).toBeGreaterThan(2);
			expect(getGlyphMeta(item.symbol)?.label).toBe(item.label);
			expect(parseNag(item.nag)?.symbol).toBe(item.symbol);
			expect(glyphToNag(item.symbol)).toBe(item.nag);
		}
	});

	it('round-trips evalGlyph, nicheGlyph, and commentLabel through PGN', () => {
		let tree = createMoveTree();
		const e4 = playMoveOnTree(tree, 'e2', 'e4')!;
		tree = setNodeGlyph(e4.tree, e4.node.id, '!!');
		tree = setNodeEvalGlyph(tree, e4.node.id, '±');
		tree = setNodeNicheGlyph(tree, e4.node.id, '⨀');
		tree = setNodeCommentLabel(tree, e4.node.id, 'Critical moment');
		tree = setNodeComment(tree, e4.node.id, 'Controls d5 and f5.');

		const pgn = exportPgn(tree);
		expect(pgn).toContain('$3 $16 $22');
		expect(pgn).toContain('{[Critical moment] Controls d5 and f5.}');

		const reimported = importPgn(pgn);
		const firstMove = reimported.nodes[reimported.nodes[reimported.rootId].childrenIds[0]];
		expect(firstMove.glyph).toBe('!!');
		expect(firstMove.evalGlyph).toBe('±');
		expect(firstMove.nicheGlyph).toBe('⨀');
		expect(firstMove.commentLabel).toBe('Critical moment');
		expect(firstMove.comment).toBe('Controls d5 and f5.');
	});

	it('supports Pawns & Kings preset, castling rights, and en passant FEN mutators', () => {
		const pk = pawnsAndKingsFen('b');
		expect(pk).toBe('4k3/pppppppp/8/8/8/8/PPPPPPPP/4K3 b - - 0 1');
		expect(getValidEnPassantSquares(pk)).toEqual(['a3', 'b3', 'c3', 'd3', 'e3', 'f3', 'g3', 'h3']);

		const withCastling = setFenCastling(pk, { K: true, Q: false, k: true, q: false });
		expect(parseFenCastling(withCastling)).toEqual({ K: true, Q: false, k: true, q: false });

		const withEp = setFenEnPassant(withCastling, 'e3');
		expect(parseFenEnPassant(withEp)).toBe('e3');
		expect(setFenEnPassant(withEp, 'e6').split(' ')[3]).toBe('-');
	});

	it('prunes strict descendant moves and variations after activeNodeId', () => {
		let tree = importPgn('1. e4 e5 (1... c5 2. Nf3 d6) 2. Nf3 Nc6 *');
		const root = tree.nodes[tree.rootId];
		const e4Id = root.childrenIds[0];
		const e5Id = tree.nodes[e4Id].childrenIds[0];
		const c5Id = tree.nodes[e4Id].childrenIds[1];

		// Leaf node: nothing pruned
		const leafResult = pruneMoveTreeAfterActive(stepToEnd(tree));
		expect(leafResult.hiddenFutureCount).toBe(0);

		// Active at 1.e4: hides 1...e5, 2.Nf3, 2...Nc6 AND 1...c5, 2.Nf3, 2...d6 (6 nodes)
		const atE4 = pruneMoveTreeAfterActive(selectNode(tree, e4Id));
		expect(atE4.hiddenFutureCount).toBe(6);
		expect(atE4.tree.nodes[e4Id].childrenIds).toEqual([]);
		expect(atE4.tree.nodes[e5Id]).toBeUndefined();
		expect(atE4.tree.nodes[c5Id]).toBeUndefined();

		// Active at root: hides all 7 moves
		const atRoot = pruneMoveTreeAfterActive(selectNode(tree, tree.rootId));
		expect(atRoot.hiddenFutureCount).toBe(7);
		expect(atRoot.tree.nodes[atRoot.tree.rootId].childrenIds).toEqual([]);
	});

	it('parses typed Last Move coordinates, derives En Passant, and preserves root highlight', () => {
		expect(parseLastMoveInput('e2e4')).toEqual({ from: 'e2', to: 'e4', uci: 'e2e4' });
		expect(parseLastMoveInput('E7-E5')).toEqual({ from: 'e7', to: 'e5', uci: 'e7e5' });
		expect(parseLastMoveInput('e2e2')).toBeNull();
		expect(parseLastMoveInput('z9a1')).toBeNull();

		const afterE4 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';
		expect(deriveEnPassantFromLastMove(afterE4, 'e2', 'e4')).toBe('e3');
		expect(deriveEnPassantFromLastMove(afterE4, 'g1', 'f3')).toBe('-');

		const afterD5 = 'rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2';
		expect(deriveEnPassantFromLastMove(afterD5, 'd7', 'd5')).toBe('d6');
		// Wrong side to move returns '-'
		expect(deriveEnPassantFromLastMove(afterE4, 'd7', 'd5')).toBe('-');

		const tree = createMoveTree(afterE4, 'e2e4');
		expect(getLastMoveSquares(tree)).toEqual({ from: 'e2', to: 'e4' });
	});

	it('detects forward piece glide deltas and ignores backward/stationary transitions', () => {
		const startFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
		const afterE4 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1';

		// Forward e2 -> e4 (white orientation: +2 rows down from target = +200%)
		expect(detectForwardGlide(startFen, afterE4, { from: 'e2', to: 'e4' }, 'w')).toEqual({
			square: 'e4',
			dxPct: 0,
			dyPct: 200
		});

		// Black orientation flips vertical delta
		expect(detectForwardGlide(startFen, afterE4, { from: 'e2', to: 'e4' }, 'b')).toEqual({
			square: 'e4',
			dxPct: 0,
			dyPct: -200
		});

		// Backward step (piece was NOT on lastMove.from in prevFen) returns null
		expect(detectForwardGlide(afterE4, startFen, { from: 'e2', to: 'e4' }, 'w')).toBeNull();
	});

	it('converts UCI PV lines to numbered SAN/figurine notation and renders all 3 Lichess piece sets', () => {
		const startFen = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
		expect(uciPvToSan(startFen, ['e2e4', 'c7c5', 'g1f3', 'd7d6'], 'letter')).toBe(
			'1. e4 c5 2. Nf3 d6'
		);
		expect(uciPvToSan(startFen, ['e2e4', 'c7c5', 'g1f3', 'd7d6'], 'figurine')).toBe(
			'1. e4 c5 2. ♘f3 d6'
		);

		const afterE4 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1';
		expect(uciPvToSan(afterE4, ['c7c5', 'g1f3'], 'letter')).toBe('1... c5 2. Nf3');

		expect(formatSan('Nf3+', 'figurine', 'w')).toBe('♘f3+');
		expect(formatSan('e8=Q#', 'figurine', 'w')).toBe('e8=♕#');
		expect(formatSan('Nf3+', 'letter', 'w')).toBe('Nf3+');

		// Kingless custom FEN falls back cleanly to UCI
		expect(uciPvToSan('8/8/8/8/8/8/8/8 w - - 0 1', ['e2e4', 'e7e5'], 'letter')).toBe('e2e4 e7e5');

		// All 3 piece sets render valid SVGs
		for (const setId of PIECE_SETS) {
			const svg = getPieceSvg({ color: 'b', type: 'n' }, setId);
			expect(svg.startsWith('<svg ')).toBe(true);
			expect(svg).toContain('viewBox=');
		}
	});

	it('preserves PGN player/event/timecontrol headers and extracts [%clk] cleanly', () => {
		const rawPgn = [
			'[Event "Titled Tuesday"]',
			'[White "Hikaru"]',
			'[Black "Magnus"]',
			'[WhiteElo "2950"]',
			'[BlackElo "2980"]',
			'[TimeControl "180+1"]',
			'',
			'1. e4 {[%clk 0:02:59]} e5 {[%clk 0:02:58] [Mainline] Solid reply} *'
		].join('\n');

		const imported = importPgn(rawPgn);
		expect(imported.headers).toMatchObject({
			event: 'Titled Tuesday',
			white: 'Hikaru',
			black: 'Magnus',
			whiteElo: '2950',
			blackElo: '2980',
			timeControl: '180+1'
		});

		const e4 = imported.nodes[imported.nodes[imported.rootId].childrenIds[0]];
		const e5 = imported.nodes[e4.childrenIds[0]];
		expect(e4.clock).toBe('0:02:59');
		expect(e4.comment).toBeUndefined();
		expect(e5.clock).toBe('0:02:58');
		expect(e5.commentLabel).toBe('Mainline');
		expect(e5.comment).toBe('Solid reply');

		const exported = exportPgn(imported);
		expect(exported).toContain('[White "Hikaru"]');
		expect(exported).toContain('[%clk 0:02:59]');
	});

	it('validates Free-Edit positions for engine eval including 5 h-pawns and 4 light-squared bishops', () => {
		// Unusual Free-Edit material counts must be evaluable
		expect(
			validatePositionForEngine('4k3/7P/7P/7P/7P/7P/8/4K3 w - - 0 1')
		).toEqual({ valid: true });
		expect(
			validatePositionForEngine('4k3/8/8/8/8/8/B1B5/4KB1B w - - 0 1')
		).toEqual({ valid: true });

		// Missing king, touching kings, rank-1/8 pawn, and non-moving side in check fail cleanly
		expect(validatePositionForEngine('8/8/8/8/8/8/8/4K3 w - - 0 1').valid).toBe(false);
		expect(validatePositionForEngine('8/8/8/4k3/4K3/8/8/8 w - - 0 1')).toEqual({
			valid: false,
			reason: 'Kings cannot touch'
		});
		expect(validatePositionForEngine('4k2P/8/8/8/8/8/8/4K3 w - - 0 1')).toEqual({
			valid: false,
			reason: 'Pawns cannot be on Rank 1 or Rank 8'
		});
		expect(validatePositionForEngine('4k3/8/8/8/8/8/4R3/4K3 w - - 0 1').valid).toBe(false);
	});

	it('parses [%cal] arrows, [%csl] highlights, $15, and Chess.com fractional clocks + multiline [%timestamp]', () => {
		const chesscomPgn = [
			'[Event "Live Chess"]',
			'[Site "Chess.com"]',
			'[White "ponzi_0"]',
			'[Black "opponent"]',
			'[TimeControl "180"]',
			'[ECO "D86"]',
			'[Termination "ponzi_0 won on time"]',
			'[Link "https://www.chess.com/game/live/12345"]',
			'[Orientation "black"]',
			'',
			'1. d4 {[%clk 0:02:59.9][%timestamp 1][%eval 0.25]} 1... Nf6 {[%clk 0:02:58.6][%timestamp\n14][%cal Rg8f6,Ye7e5][%csl Gf6]} 2. c4 {[%clk 0:00:00.6]} 2... g6 $15 *'
		].join('\n');

		const imported = importPgn(chesscomPgn);
		expect(imported.headers).toMatchObject({
			site: 'Chess.com',
			timeControl: '180',
			eco: 'D86',
			termination: 'ponzi_0 won on time',
			link: 'https://www.chess.com/game/live/12345',
			orientation: 'black'
		});

		const d4 = imported.nodes[imported.nodes[imported.rootId].childrenIds[0]];
		const nf6 = imported.nodes[d4.childrenIds[0]];
		const c4 = imported.nodes[nf6.childrenIds[0]];
		const g6 = imported.nodes[c4.childrenIds[0]];

		expect(d4.clock).toBe('0:02:59.9');
		expect(d4.timestampTenths).toBe(1);
		expect(d4.comment).toBeUndefined();
		expect(d4.commentLabel).toBeUndefined();

		expect(nf6.clock).toBe('0:02:58.6');
		expect(nf6.timestampTenths).toBe(14);
		expect(nf6.comment).toBeUndefined();
		expect(nf6.commentLabel).toBeUndefined();
		expect(nf6.annotations?.arrows).toEqual([
			{ from: 'g8', to: 'f6', color: 'red' },
			{ from: 'e7', to: 'e5', color: 'yellow' }
		]);
		expect(nf6.annotations?.highlights).toEqual([{ square: 'f6', color: 'green' }]);

		expect(g6.evalGlyph).toBe('⩱');

		expect(formatTimeControl('180')).toBe('3+0');
		expect(formatTimeControl('180+2')).toBe('3+2');
		expect(formatClockDisplay('0:02:59.9')).toBe('2:59');
		expect(formatClockDisplay('0:00:00.6')).toBe('0:00.6');

		const exported = exportPgn(imported);
		expect(exported).toContain('[TimeControl "180"]');
		expect(exported).toContain('[Termination "ponzi_0 won on time"]');
		expect(exported).toContain('[Link "https://www.chess.com/game/live/12345"]');
		expect(exported).toContain('[%timestamp 14]');
		expect(exported).toContain('[%cal Rg8f6,Ye7e5]');
		expect(exported).toContain('[%csl Gf6]');
	});

	it('classifies move, capture, en passant, castle, and check sounds while ignoring board resets', () => {
		expect(
			classifyMoveSound(
				'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
				'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1',
				{ from: 'e2', to: 'e4' }
			)
		).toBe('move');

		expect(
			classifyMoveSound(
				'rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2',
				'rnbqkbnr/ppp1pppp/8/3P4/8/8/PPPP1PPP/RNBQKBNR b KQkq - 0 2',
				{ from: 'e4', to: 'd5' }
			)
		).toBe('capture');

		expect(
			classifyMoveSound(
				'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4',
				'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQ1RK1 b kq - 5 4',
				{ from: 'e1', to: 'g1' }
			)
		).toBe('castle');

		expect(
			classifyMoveSound(
				'rnbqkbnr/ppppp2p/5p2/6p1/4P3/3P4/PPP2PPP/RNBQKBNR w KQkq - 0 3',
				'rnbqkbnr/ppppp2p/5p2/6pQ/4P3/3P4/PPP2PPP/RNB1KBNR b KQkq - 1 3',
				{ from: 'd1', to: 'h5' }
			)
		).toBe('check');

		// Full board reset / chapter jump (>4 changed squares) must stay silent
		expect(
			classifyMoveSound(
				'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
				'7k/8/8/8/8/8/7P/5B1K w - - 0 1',
				{ from: 'e2', to: 'e4' }
			)
		).toBeNull();
	});

	it('builds Markdown lesson bundles with PGN and conditional Coach Notes', () => {
		const tree = importPgn('1. e4 e5 2. Nf3 {[Developing] Controls the center} *');
		const studentMd = buildLessonMarkdownBundle({
			title: 'Italian Intro',
			chapters: [{ title: 'Chapter 1', moveTree: tree, coachNotes: 'Secret coach prompt' }],
			lessonNotes: 'Remember to develop knights first.',
			includeCoachNotes: false,
			exportedDate: '2026-12-22'
		});
		expect(studentMd).toContain('# Italian Intro');
		expect(studentMd).toContain('## Lesson Notes');
		expect(studentMd).toContain('### Key Annotations');
		expect(studentMd).toContain('[Developing] Controls the center');
		expect(studentMd).toContain('```pgn');
		expect(studentMd).not.toContain('Secret coach prompt');

		const coachMd = buildLessonMarkdownBundle({
			title: 'Italian Intro',
			chapters: [{ title: 'Chapter 1', moveTree: tree, coachNotes: 'Secret coach prompt' }],
			includeCoachNotes: true,
			exportedDate: '2026-12-22'
		});
		expect(coachMd).toContain('### Coach Notes');
		expect(coachMd).toContain('Secret coach prompt');
	});

	it('parses single and multi-game PGN files into StudyChapters via parsePgnFileToChapters', () => {
		const multiPgn = [
			'[Event "Game One"]',
			'[White "Alice"]',
			'[Black "Bob"]',
			'[ECO "C20"]',
			'',
			'1. e4 e5 2. Qh5 *',
			'',
			'[Event "Game Two"]',
			'[White "Carol"]',
			'[Black "Dave"]',
			'',
			'1. d4 d5 2. c4 *'
		].join('\n');

		const parsed = parsePgnFileToChapters(multiPgn, 'club_games.pgn');
		expect(parsed.title).toBe('club games');
		expect(parsed.chapters).toHaveLength(2);
		expect(parsed.chapters[0].title).toBe('Alice vs Bob');
		expect(parsed.chapters[1].title).toBe('Carol vs Dave');
		expect(parsed.chapters[0].moveTree.headers?.eco).toBe('C20');
	});
});
