import {
	createMoveTree,
	playMoveOnTree,
	pruneMoveTreeAfterActive,
	selectNode,
	setNodeAnnotations,
	setNodeComment,
	setNodeCommentLabel,
	setNodeGlyph
} from '$lib/chess/moveTree';
import { importPgn } from '$lib/chess/pgn';
import { STARTING_FEN, type MoveTreeState } from '$lib/chess/types';
import {
	DEFAULT_CLASSROOM_SETTINGS,
	type ClassroomSettings,
	type StudentMoveVisibility
} from '$lib/types/db';
import type { EffectiveParticipantPermissions } from '$lib/types/live';

export interface DemoChapter {
	id: string;
	title: string;
	startingFen: string;
	moveTree: MoveTreeState;
	coachNotes: string;
	coachCursorNodeId: string;
}

export interface DemoParticipant {
	actorId: string;
	displayName: string;
	roleInRoom: 'coach' | 'student' | 'guest';
}

export const DEMO_PARTICIPANTS: DemoParticipant[] = [
	{ actorId: 'demo_coach', displayName: 'Coach Emily', roleInRoom: 'coach' },
	{ actorId: 'demo_student', displayName: 'Adi', roleInRoom: 'student' },
	{ actorId: 'demo_guest', displayName: 'Guest Knight 67', roleInRoom: 'guest' }
];

export function createInitialDemoSettings(): ClassroomSettings {
	return { ...DEFAULT_CLASSROOM_SETTINGS };
}

function buildOperaGameChapter(): DemoChapter {
	const operaPgn = [
		'[Event "Paris Opera"]',
		'[Site "Paris FRA"]',
		'[Date "1858"]',
		'[White "Paul Morphy"]',
		'[Black "Duke of Brunswick & Count Isouard"]',
		'[Result "1-0"]',
		'',
		'1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5! (10. Bb3 a5 {Solid, but Morphy chooses the immediate sacrifice.}) 10... cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+!! Nxb8 17. Rd8# 1-0'
	].join('\n');

	let tree = importPgn(operaPgn);

	// Walk mainline to 10. Nxb5 (ply 19) to attach arrows, comment, and coach cursor
	let cursorId = tree.rootId;
	let step = 0;
	while (step < 19 && tree.nodes[cursorId]?.childrenIds[0]) {
		cursorId = tree.nodes[cursorId].childrenIds[0];
		step += 1;
	}

	tree = setNodeAnnotations(tree, cursorId, {
		arrows: [
			{ from: 'b5', to: 'd7', color: 'green' },
			{ from: 'c4', to: 'b5', color: 'blue' }
		],
		highlights: [{ square: 'b5', color: 'yellow' }]
	});
	tree = setNodeCommentLabel(tree, cursorId, 'Opera Sacrifice');
	tree = setNodeComment(
		tree,
		cursorId,
		'Morphy sacrifices a full knight to open lines against the uncastled king. Switch View As to Student to see future moves hidden!'
	);

	// Annotate 16. Qb8+!!
	let qb8Id = cursorId;
	while (tree.nodes[qb8Id]?.childrenIds[0]) {
		const nextId = tree.nodes[qb8Id].childrenIds[0];
		qb8Id = nextId;
		if (tree.nodes[qb8Id]?.san === 'Qb8+') {
			tree = setNodeGlyph(tree, qb8Id, '!!');
			tree = setNodeCommentLabel(tree, qb8Id, 'Deflection');
			tree = setNodeComment(tree, qb8Id, 'Deflecting the knight so Rd8# delivers mate.');
			tree = setNodeAnnotations(tree, qb8Id, {
				arrows: [{ from: 'd1', to: 'd8', color: 'red' }],
				highlights: [{ square: 'd8', color: 'red' }]
			});
			break;
		}
	}

	tree = selectNode(tree, cursorId);

	return {
		id: 'demo_chap_opera',
		title: "1. Morphy's Opera Game (1858)",
		startingFen: STARTING_FEN,
		moveTree: tree,
		coachNotes:
			'Ask Adi why 10. Nxb5! works before revealing 11. Bxb5+ and the back-rank finish. Use Student Access to lock or unlock Engine and Database.',
		coachCursorNodeId: cursorId
	};
}

function buildWrongBishopFortressChapter(): DemoChapter {
	const startingFen = '8/6k1/7K/7P/8/7B/8/8 w - - 0 1';
	let tree = createMoveTree(startingFen);
	const rootId = tree.rootId;

	tree = setNodeCommentLabel(tree, rootId, 'Wrong-Bishop Fortress');
	tree = setNodeComment(
		tree,
		rootId,
		'White has a light-squared bishop (Bh3) and an h-pawn, but h8 is a dark square! Black simply stays in the corner (Kg8/Kh8) for a 0.00 draw. Try opening Free-Edit and stacking extra White h-pawns or light-squared bishops: Stockfish still evaluates 0.00!'
	);
	tree = setNodeAnnotations(tree, rootId, {
		arrows: [{ from: 'h5', to: 'h8', color: 'yellow' }],
		highlights: [
			{ square: 'h8', color: 'red' },
			{ square: 'h3', color: 'blue' }
		]
	});

	const kh8 = playMoveOnTree(tree, 'h6', 'g5');
	if (kh8) {
		tree = setNodeComment(kh8.tree, kh8.node.id, 'White tries to make progress, but Black holds g8/h8.');
	}
	tree = selectNode(tree, rootId);

	return {
		id: 'demo_chap_fortress',
		title: '2. Wrong-Bishop & h-Pawn Fortress',
		startingFen,
		moveTree: tree,
		coachNotes:
			'Enable Free Movement in Student Access or toggle Free-Edit to stack multiple h-pawns and light-squared bishops. Notice dragging two Kings adjacent triggers the Engine Unevaluable safeguard.',
		coachCursorNodeId: rootId
	};
}

export function createInitialDemoChapters(): DemoChapter[] {
	return [buildOperaGameChapter(), buildWrongBishopFortressChapter()];
}

export function computeDemoPermissions(
	viewAs: 'coach' | 'student',
	settings: ClassroomSettings,
	globalFreeze: boolean
): EffectiveParticipantPermissions {
	if (viewAs === 'coach') {
		return {
			isCoach: true,
			frozen: false,
			canMove: true,
			canFreeEdit: true,
			canAnnotate: true,
			moveVisibility: 'full',
			canUseEngine: true,
			canUseOpeningsDb: true,
			canChat: true,
			canEditName: false
		};
	}

	return {
		isCoach: false,
		frozen: globalFreeze,
		canMove: !globalFreeze && settings.allowStudentMoves,
		canFreeEdit: !globalFreeze && settings.allowStudentFreeEdit,
		canAnnotate: !globalFreeze && settings.allowStudentNotations,
		moveVisibility: settings.studentMoveVisibility,
		canUseEngine: settings.allowEngineEval,
		canUseOpeningsDb: settings.allowOpeningsDb,
		canChat: !settings.chatMuted && !globalFreeze,
		canEditName: false
	};
}

export function projectDemoTreeForView(
	chapter: DemoChapter,
	viewAs: 'coach' | 'student',
	moveVisibility: StudentMoveVisibility
): MoveTreeState {
	if (viewAs === 'coach' || moveVisibility === 'full') {
		return chapter.moveTree;
	}
	if (moveVisibility === 'hidden') {
		const realRoot = chapter.moveTree.nodes[chapter.moveTree.rootId];
		if (!realRoot) {
			return createMoveTree(chapter.startingFen);
		}
		return {
			version: 1,
			rootId: realRoot.id,
			activeNodeId: realRoot.id,
			...(chapter.moveTree.headers ? { headers: chapter.moveTree.headers } : {}),
			nodes: {
				[realRoot.id]: {
					...realRoot,
					childrenIds: []
				}
			}
		};
	}
	const cursorId = chapter.moveTree.nodes[chapter.coachCursorNodeId]
		? chapter.coachCursorNodeId
		: chapter.moveTree.rootId;
	return pruneMoveTreeAfterActive(selectNode(chapter.moveTree, cursorId)).tree;
}
