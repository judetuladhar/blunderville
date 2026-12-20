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
	{ actorId: 'demo_coach', displayName: 'Coach Maya', roleInRoom: 'coach' },
	{ actorId: 'demo_student', displayName: 'Alex', roleInRoom: 'student' },
	{ actorId: 'demo_guest', displayName: 'Guest Knight 42', roleInRoom: 'guest' }
];

export function createInitialDemoSettings(): ClassroomSettings {
	return { ...DEFAULT_CLASSROOM_SETTINGS };
}

function playStep(
	tree: MoveTreeState,
	from: string,
	to: string
): { tree: MoveTreeState; nodeId: string } {
	const res = playMoveOnTree(tree, from, to);
	if (!res) {
		throw new Error(`Invalid demo move ${from}->${to}`);
	}
	return { tree: res.tree, nodeId: res.node.id };
}

function buildItalianChapter(): DemoChapter {
	let tree = createMoveTree(STARTING_FEN);
	const seq: Array<[string, string]> = [
		['e2', 'e4'],
		['e7', 'e5'],
		['g1', 'f3'],
		['b8', 'c6'],
		['f1', 'c4'],
		['g8', 'f6'],
		['f3', 'g5']
	];
	for (const [from, to] of seq) {
		tree = playStep(tree, from, to).tree;
	}

	const cursorId = tree.activeNodeId;
	tree = setNodeAnnotations(tree, cursorId, {
		arrows: [
			{ from: 'g5', to: 'f7', color: 'green' },
			{ from: 'c4', to: 'f7', color: 'green' }
		],
		highlights: [{ square: 'f7', color: 'red' }]
	});
	tree = setNodeCommentLabel(tree, cursorId, 'Tactical Target');
	tree = setNodeComment(
		tree,
		cursorId,
		'Both the knight and bishop eye f7. How should Black respond?'
	);

	const d5 = playStep(tree, 'd7', 'd5');
	tree = setNodeGlyph(d5.tree, d5.nodeId, '!');

	const exd5 = playStep(tree, 'e4', 'd5');
	tree = exd5.tree;

	const na5 = playStep(tree, 'c6', 'a5');
	tree = setNodeGlyph(na5.tree, na5.nodeId, '!');
	tree = setNodeCommentLabel(tree, na5.nodeId, 'Mainline Counterplay');
	tree = setNodeComment(
		tree,
		na5.nodeId,
		'Instead of recapturing immediately, Black counterattacks the bishop on c4.'
	);

	// Sideline from 5. exd5: 5... Nxd5?! 6. Nxf7!
	tree = selectNode(tree, exd5.nodeId);
	const nxd5 = playStep(tree, 'f6', 'd5');
	tree = setNodeGlyph(nxd5.tree, nxd5.nodeId, '?!');
	const nxf7 = playStep(tree, 'g5', 'f7');
	tree = setNodeGlyph(nxf7.tree, nxf7.nodeId, '!');
	tree = setNodeCommentLabel(tree, nxf7.nodeId, 'Fried Liver');
	tree = setNodeComment(
		tree,
		nxf7.nodeId,
		'White sacrifices the knight to drag the Black king into the center.'
	);

	tree = selectNode(tree, cursorId);

	return {
		id: 'demo_chap_italian',
		title: '1. Italian Game: Fried Liver & Counterplay',
		startingFen: STARTING_FEN,
		moveTree: tree,
		coachNotes:
			'Ask students why 4... Nxd5?! runs into trouble before revealing 5... Na5! Switch View As to Student to test anti-spoiler pruning.',
		coachCursorNodeId: cursorId
	};
}

function buildLucenaChapter(): DemoChapter {
	const startingFen = '1K1k4/1P6/8/8/8/8/r7/4R3 w - - 0 1';
	let tree = createMoveTree(startingFen);
	const re4 = playStep(tree, 'e1', 'e4');
	tree = setNodeGlyph(re4.tree, re4.nodeId, '!');
	tree = setNodeAnnotations(tree, re4.nodeId, {
		arrows: [{ from: 'e4', to: 'd4', color: 'blue' }],
		highlights: [{ square: 'd4', color: 'yellow' }]
	});
	tree = setNodeCommentLabel(tree, re4.nodeId, 'Building the Bridge');
	tree = setNodeComment(
		tree,
		re4.nodeId,
		'Cut off the Black king and prepare to shield checks from the fourth rank.'
	);
	const cursorId = re4.nodeId;

	const rb2 = playStep(tree, 'a2', 'b2');
	tree = setNodeAnnotations(rb2.tree, rb2.nodeId, {
		arrows: [{ from: 'b8', to: 'a7', color: 'green' }],
		highlights: []
	});
	tree = selectNode(tree, cursorId);

	return {
		id: 'demo_chap_lucena',
		title: '2. Endgame Drill: Lucena Position',
		startingFen,
		moveTree: tree,
		coachNotes:
			'Try enabling Free Movement for students so they can test different rook placements on the board.',
		coachCursorNodeId: cursorId
	};
}

export function createInitialDemoChapters(): DemoChapter[] {
	return [buildItalianChapter(), buildLucenaChapter()];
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
		return createMoveTree(chapter.startingFen);
	}
	const cursorId = chapter.moveTree.nodes[chapter.coachCursorNodeId]
		? chapter.coachCursorNodeId
		: chapter.moveTree.rootId;
	return pruneMoveTreeAfterActive(selectNode(chapter.moveTree, cursorId)).tree;
}
