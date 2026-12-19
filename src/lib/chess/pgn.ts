import { Chess } from 'chess.js';
import {
	createMoveTree,
	playMoveOnTree,
	setNodeComment,
	setNodeGlyph
} from './moveTree';
import { STARTING_FEN, type ChessNode, type MoveGlyph, type MoveTreeState } from './types';

const NAG_TO_GLYPH: Record<string, MoveGlyph> = {
	$1: '!',
	$2: '?',
	$3: '!!',
	$4: '??',
	$5: '!?',
	$6: '?!'
};

const GLYPH_TO_NAG: Record<MoveGlyph, string> = {
	'!': '$1',
	'?': '$2',
	'!!': '$3',
	'??': '$4',
	'!?': '$5',
	'?!': '$6'
};

const RESULT_TOKENS = new Set(['1-0', '0-1', '1/2-1/2', '*']);

type Token =
	| { kind: 'open_rav' }
	| { kind: 'close_rav' }
	| { kind: 'comment'; text: string }
	| { kind: 'nag'; glyph: MoveGlyph }
	| { kind: 'word'; text: string };

function tokenizePgnBody(body: string): Token[] {
	const tokens: Token[] = [];
	let i = 0;

	while (i < body.length) {
		const ch = body[i];
		if (/\s/.test(ch)) {
			i += 1;
			continue;
		}
		if (ch === '(') {
			tokens.push({ kind: 'open_rav' });
			i += 1;
			continue;
		}
		if (ch === ')') {
			tokens.push({ kind: 'close_rav' });
			i += 1;
			continue;
		}
		if (ch === '{') {
			const end = body.indexOf('}', i + 1);
			const text = (end === -1 ? body.slice(i + 1) : body.slice(i + 1, end))
				.replace(/\s+/g, ' ')
				.trim();
			if (text) {
				tokens.push({ kind: 'comment', text });
			}
			i = end === -1 ? body.length : end + 1;
			continue;
		}
		if (ch === ';') {
			const nl = body.indexOf('\n', i + 1);
			i = nl === -1 ? body.length : nl + 1;
			continue;
		}

		let end = i;
		while (end < body.length && !/[\s(){};]/.test(body[end])) {
			end += 1;
		}
		const word = body.slice(i, end);
		i = end;

		if (word in NAG_TO_GLYPH) {
			tokens.push({ kind: 'nag', glyph: NAG_TO_GLYPH[word] });
		} else {
			tokens.push({ kind: 'word', text: word });
		}
	}

	return tokens;
}

function extractTrailingGlyph(sanWord: string): { san: string; glyph?: MoveGlyph } {
	const suffixes: MoveGlyph[] = ['!!', '??', '!?', '?!', '!', '?'];
	for (const suffix of suffixes) {
		if (sanWord.endsWith(suffix)) {
			return { san: sanWord.slice(0, -suffix.length), glyph: suffix };
		}
	}
	return { san: sanWord };
}

function isMoveNumberToken(word: string): boolean {
	return /^\d+\.{1,3}$/.test(word) || /^\.+$/.test(word);
}

export function importPgn(pgn: string): MoveTreeState {
	const headerRegex = /^\s*\[([A-Za-z0-9_]+)\s+"([^"]*)"\]\s*$/gm;
	let fenHeader = STARTING_FEN;
	let match: RegExpExecArray | null;
	let lastHeaderEnd = 0;

	while ((match = headerRegex.exec(pgn)) !== null) {
		if (match[1] === 'FEN' && match[2].trim()) {
			fenHeader = match[2].trim();
		}
		lastHeaderEnd = headerRegex.lastIndex;
	}

	const body = pgn.slice(lastHeaderEnd);
	const tokens = tokenizePgnBody(body);
	let tree = createMoveTree(fenHeader);

	const parseSequence = (startIndex: number, startNodeId: string): number => {
		let idx = startIndex;
		let cursorNodeId = startNodeId;
		let lastMovedNodeId: string | null = null;

		while (idx < tokens.length) {
			const tok = tokens[idx];
			if (tok.kind === 'close_rav') {
				return idx + 1;
			}
			if (tok.kind === 'open_rav') {
				const branchParentId = tree.nodes[cursorNodeId]?.parentId ?? startNodeId;
				idx = parseSequence(idx + 1, branchParentId);
				continue;
			}
			if (tok.kind === 'comment') {
				const targetId = lastMovedNodeId ?? cursorNodeId;
				const existing = tree.nodes[targetId]?.comment;
				tree = setNodeComment(tree, targetId, existing ? `${existing} ${tok.text}` : tok.text);
				idx += 1;
				continue;
			}
			if (tok.kind === 'nag') {
				if (lastMovedNodeId) {
					tree = setNodeGlyph(tree, lastMovedNodeId, tok.glyph);
				}
				idx += 1;
				continue;
			}

			const word = tok.text;
			if (isMoveNumberToken(word) || RESULT_TOKENS.has(word)) {
				idx += 1;
				continue;
			}

			const { san, glyph } = extractTrailingGlyph(word);
			const parentFen = tree.nodes[cursorNodeId]?.fen;
			if (parentFen) {
				try {
					const chess = new Chess(parentFen);
					const move = chess.move(san);
					if (move) {
						tree = { ...tree, activeNodeId: cursorNodeId };
						const played = playMoveOnTree(
							tree,
							move.from,
							move.to,
							move.promotion as 'q' | 'r' | 'b' | 'n' | undefined
						);
						if (played) {
							tree = played.tree;
							cursorNodeId = played.node.id;
							lastMovedNodeId = played.node.id;
							if (glyph) {
								tree = setNodeGlyph(tree, lastMovedNodeId, glyph);
							}
						}
					}
				} catch {
					// Skip unrecognized SAN tokens gracefully
				}
			}
			idx += 1;
		}
		return idx;
	};

	parseSequence(0, tree.rootId);
	return { ...tree, activeNodeId: tree.rootId };
}

function parseFenClock(fen: string): { isBlackTurn: boolean; fullmove: number } {
	const parts = fen.trim().split(/\s+/);
	const isBlackTurn = parts[1] === 'b';
	const fullmove = Number.parseInt(parts[5] ?? '1', 10);
	return {
		isBlackTurn,
		fullmove: Number.isFinite(fullmove) && fullmove > 0 ? fullmove : 1
	};
}

function formatMoveNumber(
	ply: number,
	isBlackStart: boolean,
	startFullmove: number,
	forceBlackDots: boolean
): string {
	const offset = ply - 1 + (isBlackStart ? 1 : 0);
	const moveNumber = startFullmove + Math.floor(offset / 2);
	const isWhite = offset % 2 === 0;
	if (isWhite) {
		return `${moveNumber}.`;
	}
	return forceBlackDots ? `${moveNumber}...` : '';
}

function serializeLine(
	tree: MoveTreeState,
	startNodeId: string,
	forceMoveNum: boolean,
	isBlackStart: boolean,
	startFullmove: number
): string {
	const parts: string[] = [];
	let currentId: string | undefined = startNodeId;
	let needNum = forceMoveNum;

	while (currentId) {
		const node: ChessNode | undefined = tree.nodes[currentId];
		if (!node || !node.san) {
			break;
		}

		const numStr = formatMoveNumber(node.ply, isBlackStart, startFullmove, needNum);
		const glyphStr = node.glyph ? ` ${GLYPH_TO_NAG[node.glyph]}` : '';
		parts.push(numStr ? `${numStr} ${node.san}${glyphStr}` : `${node.san}${glyphStr}`);
		needNum = false;

		if (node.comment) {
			parts.push(`{${node.comment}}`);
			needNum = true;
		}

		const parent = node.parentId ? tree.nodes[node.parentId] : undefined;
		if (parent && parent.childrenIds[0] === node.id && parent.childrenIds.length > 1) {
			for (let i = 1; i < parent.childrenIds.length; i += 1) {
				const rav = serializeLine(
					tree,
					parent.childrenIds[i],
					true,
					isBlackStart,
					startFullmove
				);
				if (rav) {
					parts.push(`(${rav})`);
				}
			}
			needNum = true;
		}

		currentId = node.childrenIds[0];
	}

	return parts.join(' ');
}

export function exportPgn(tree: MoveTreeState, headers: Record<string, string> = {}): string {
	const root = tree.nodes[tree.rootId];
	const headerLines: string[] = [];

	for (const [key, value] of Object.entries(headers)) {
		headerLines.push(`[${key} "${value}"]`);
	}
	if (root && root.fen !== STARTING_FEN) {
		headerLines.push('[SetUp "1"]');
		headerLines.push(`[FEN "${root.fen}"]`);
	}

	const { isBlackTurn, fullmove } = parseFenClock(root?.fen ?? STARTING_FEN);
	const bodyParts: string[] = [];
	if (root?.comment) {
		bodyParts.push(`{${root.comment}}`);
	}
	if (root && root.childrenIds[0]) {
		bodyParts.push(serializeLine(tree, root.childrenIds[0], true, isBlackTurn, fullmove));
	}
	bodyParts.push('*');

	const body = bodyParts.filter(Boolean).join(' ');
	return headerLines.length > 0 ? `${headerLines.join('\n')}\n\n${body}` : body;
}
