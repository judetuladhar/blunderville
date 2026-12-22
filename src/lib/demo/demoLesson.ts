import {
	createMoveTree,
	playMoveOnTree,
	pruneMoveTreeAfterActive,
	selectNode,
	setNodeComment,
	setNodeCommentLabel,
	setNodeEvalGlyph,
	setNodeGlyph,
	setNodeNicheGlyph
} from '$lib/chess/moveTree';
import { importPgn } from '$lib/chess/pgn';
import {
	STARTING_FEN,
	type EvalGlyph,
	type MoveGlyph,
	type MoveTreeState,
	type NicheGlyph
} from '$lib/chess/types';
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
	settings: ClassroomSettings;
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
		'[Event "Paris Opera House"]',
		'[Site "Paris"]',
		'[Date "1858.11.02"]',
		'[White "Paul Morphy"]',
		'[Black "Duke of Brunswick & Count Isouard"]',
		'[Result "*"]',
		'[ECO "C41"]',
		'[Opening "Philidor Defense"]',
		'[Orientation "white"]',
		'',
		'1. e4 e5 2. Nf3 d6 3. d4 Bg4?! {[First Mistake] Black pins the knight, but this allows white to take a lead in development through a forced continuation.} 4. dxe5 Bxf3 { [%cal Rf3d1,Rd6e5] } (4... dxe5 5. Qxd8+ Kxd8 6. Nxe5 $16) 5. Qxf3 dxe5 6. Bc4 { [%cal Rf3f7,Yc4f7] } 6... Nf6 7. Qb3 { [%cal Rb3b7,Rb3f7] [Double Attack] Morphy hits both b7 and f7 at once. Switch View As to Student to see future moves hidden! (for the Coach to ask whether black should defend b7 or f7) } 7... Qe7 { [%cal Ge7b4] } 8. Nc3 (8. Qxb7 Qb4+ 9. Qxb4 Bxb4+) 8... c6 9. Bg5 b5 10. Nxb5!! {[Opera Sacrifice] White sacrifices a full knight to tear open the dark squares before Black can castle.} (10. Bd3 Nbd7 $15) 10... cxb5 11. Bxb5+ Nbd7 12. O-O-O { [%cal Gd1d7,Gb5e8] } 12... Rd8 13. Rxd7!! { [%csl Gd1][%cal Gh1d1] [Exchange Sac] Removing a defender and immediately reloading the d-file with Rd1.} 13... Rxd7 14. Rd1 Qe6 { [%cal Ge6b3] } 15. Bxd7+ Nxd7 {[White to Move and Win] Find Morphy\'s famous brilliancy to force mate!} *'
	].join('\n');

	let tree = importPgn(operaPgn);

	// Position initial cursor at 7. Qb3 (ply 13, san === 'Qb3')
	let cursorId = tree.rootId;
	while (tree.nodes[cursorId]?.childrenIds[0]) {
		cursorId = tree.nodes[cursorId].childrenIds[0];
		if (tree.nodes[cursorId]?.san === 'Qb3') {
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
			'Paused at 7. Qb3! Ask Adi whether Black should defend b7 or f7, and why 8. Qxb7 allows 8... Qb4+! Advance to 15... Nxd7 so Adi can find 16. Qb8+!',
		coachCursorNodeId: cursorId,
		settings: {
			...DEFAULT_CLASSROOM_SETTINGS,
			allowOpeningsDb: true,
			allowStudentFreeEdit: false
		}
	};
}

export function applyOperaFinishIfMatched(
	tree: MoveTreeState,
	playedNodeId: string
): { tree: MoveTreeState; activeNodeId: string } {
	const playedNode = tree.nodes[playedNodeId];
	if (!playedNode || playedNode.san !== 'Qb8+') {
		return { tree, activeNodeId: playedNodeId };
	}

	let next = setNodeGlyph(tree, playedNodeId, '!!');
	next = setNodeComment(
		next,
		playedNodeId,
		'Brilliant queen sacrifice! Black is forced to capture on b8.'
	);

	const reply = playMoveOnTree(selectNode(next, playedNodeId), 'd7', 'b8');
	if (!reply) {
		return { tree: next, activeNodeId: playedNodeId };
	}

	next = setNodeComment(
		reply.tree,
		reply.node.id,
		'Black had to capture the queen. Finish the game with 17. Rd8#!'
	);
	return { tree: next, activeNodeId: reply.node.id };
}

function buildWrongBishopFortressChapter(): DemoChapter {
	const startingFen = '7k/8/8/8/8/8/7P/5B1K w - - 0 1';
	const fortressPgn = [
		'[Event "Wrong Bishop & h-Pawn Fortress"]',
		'[White "White"]',
		'[Black "Black"]',
		'[SetUp "1"]',
		`[FEN "${startingFen}"]`,
		'[Result "*"]',
		'',
		'{ [Wrong-Bishop Fortress] Black can shuffle around the h8 corner until a draw is declared. Try to win as white to see it for yourself! Toggle Free-Edit to stack extra White h-pawns or light-squared bishops and watch Stockfish still hold 0.00. } *'
	].join('\n');

	const tree = importPgn(fortressPgn);
	const rootId = tree.rootId;

	return {
		id: 'demo_chap_fortress',
		title: '2. Wrong-Bishop & h-Pawn Fortress',
		startingFen,
		moveTree: tree,
		coachNotes:
			'Enable Free Movement in Student Access or toggle Free-Edit to stack multiple h-pawns and light-squared bishops. Notice dragging two Kings adjacent triggers the Engine Unevaluable safeguard.',
		coachCursorNodeId: rootId,
		settings: {
			...DEFAULT_CLASSROOM_SETTINGS,
			allowOpeningsDb: false,
			allowStudentFreeEdit: true,
			allowEngineEval: true
		}
	};
}

export function applyDemoGlyphPatch(
	tree: MoveTreeState,
	nodeId: string,
	patch: {
		glyph?: MoveGlyph | null;
		evalGlyph?: EvalGlyph | null;
		nicheGlyph?: NicheGlyph | null;
		comment?: string | null;
		commentLabel?: string | null;
	}
): MoveTreeState {
	let next = tree;
	if (!next.nodes[nodeId]) return next;
	if (patch.glyph !== undefined) next = setNodeGlyph(next, nodeId, patch.glyph ?? undefined);
	if (patch.evalGlyph !== undefined) next = setNodeEvalGlyph(next, nodeId, patch.evalGlyph ?? undefined);
	if (patch.nicheGlyph !== undefined) next = setNodeNicheGlyph(next, nodeId, patch.nicheGlyph ?? undefined);
	if (patch.comment !== undefined) next = setNodeComment(next, nodeId, patch.comment ?? '');
	if (patch.commentLabel !== undefined) next = setNodeCommentLabel(next, nodeId, patch.commentLabel ?? '');
	return next;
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
