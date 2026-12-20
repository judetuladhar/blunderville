import { Chess } from 'chess.js';
import { glyphToNag, parseNag, type GlyphMeta } from './glyphs';
import {
	createMoveTree,
	playMoveOnTree,
	setNodeComment,
	setNodeCommentLabel,
	setNodeEvalGlyph,
	setNodeGlyph,
	setNodeNicheGlyph
} from './moveTree';
import {
	STARTING_FEN,
	type ChessNode,
	type EvalGlyph,
	type MoveGlyph,
	type MoveTreeState,
	type NicheGlyph,
	type PgnHeaders
} from './types';

const RESULT_TOKENS = new Set(['1-0', '0-1', '1/2-1/2', '*']);

type Token =
	| { kind: 'open_rav' }
	| { kind: 'close_rav' }
	| { kind: 'comment'; text: string }
	| { kind: 'nag'; meta: GlyphMeta }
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

		const nagMeta = parseNag(word);
		if (nagMeta) {
			tokens.push({ kind: 'nag', meta: nagMeta });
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

function parseCommentAndLabel(raw: string): { label?: string; text: string; clock?: string } {
	let cleaned = raw.trim();
	let clock: string | undefined;
	cleaned = cleaned
		.replace(/\[%clk\s+([^\]]+)\]/gi, (_m, val: string) => {
			clock = val.trim();
			return '';
		})
		.replace(/\s+/g, ' ')
		.trim();

	const match = /^\[([^\]]+)\]\s*(.*)$/.exec(cleaned);
	if (match) {
		return { label: match[1].trim(), text: match[2].trim(), clock };
	}
	return { text: cleaned, clock };
}

const PGN_HEADER_MAP: Record<string, keyof PgnHeaders> = {
	White: 'white',
	Black: 'black',
	WhiteElo: 'whiteElo',
	BlackElo: 'blackElo',
	Event: 'event',
	Date: 'date',
	TimeControl: 'timeControl',
	Result: 'result'
};

export function importPgn(pgn: string): MoveTreeState {
	const headerRegex = /^\s*\[([A-Za-z0-9_]+)\s+"([^"]*)"\]\s*$/gm;
	let fenHeader = STARTING_FEN;
	const headers: PgnHeaders = {};
	let match: RegExpExecArray | null;
	let lastHeaderEnd = 0;

	while ((match = headerRegex.exec(pgn)) !== null) {
		const key = match[1];
		const val = match[2].trim();
		if (key === 'FEN' && val) {
			fenHeader = val;
		} else if (PGN_HEADER_MAP[key] && val && val !== '?') {
			headers[PGN_HEADER_MAP[key]] = val;
		}
		lastHeaderEnd = headerRegex.lastIndex;
	}

	const body = pgn.slice(lastHeaderEnd);
	const tokens = tokenizePgnBody(body);
	let tree = createMoveTree(fenHeader);
	if (Object.keys(headers).length > 0) {
		tree = { ...tree, headers };
	}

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
				const parsed = parseCommentAndLabel(tok.text);
				if (parsed.clock && tree.nodes[targetId]) {
					tree = {
						...tree,
						nodes: {
							...tree.nodes,
							[targetId]: { ...tree.nodes[targetId], clock: parsed.clock }
						}
					};
				}
				if (parsed.label) {
					tree = setNodeCommentLabel(tree, targetId, parsed.label);
				}
				if (parsed.text) {
					const existing = tree.nodes[targetId]?.comment;
					tree = setNodeComment(tree, targetId, existing ? `${existing} ${parsed.text}` : parsed.text);
				}
				idx += 1;
				continue;
			}
			if (tok.kind === 'nag') {
				if (lastMovedNodeId) {
					if (tok.meta.category === 'move') {
						tree = setNodeGlyph(tree, lastMovedNodeId, tok.meta.symbol as MoveGlyph);
					} else if (tok.meta.category === 'eval') {
						tree = setNodeEvalGlyph(tree, lastMovedNodeId, tok.meta.symbol as EvalGlyph);
					} else {
						tree = setNodeNicheGlyph(tree, lastMovedNodeId, tok.meta.symbol as NicheGlyph);
					}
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

function serializeCommentBlock(
	label: string | undefined,
	comment: string | undefined,
	clock: string | undefined
): string {
	const parts: string[] = [];
	if (clock) parts.push(`[%clk ${clock}]`);
	if (label && comment) parts.push(`[${label}] ${comment}`);
	else if (label) parts.push(`[${label}]`);
	else if (comment) parts.push(comment);
	if (parts.length === 0) return '';
	return `{${parts.join(' ')}}`;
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
		const nags = [
			node.glyph ? glyphToNag(node.glyph) : '',
			node.evalGlyph ? glyphToNag(node.evalGlyph) : '',
			node.nicheGlyph ? glyphToNag(node.nicheGlyph) : ''
		].filter(Boolean);
		const nagSuffix = nags.length > 0 ? ` ${nags.join(' ')}` : '';
		parts.push(numStr ? `${numStr} ${node.san}${nagSuffix}` : `${node.san}${nagSuffix}`);
		needNum = false;

		const commentBlock = serializeCommentBlock(node.commentLabel, node.comment, node.clock);
		if (commentBlock) {
			parts.push(commentBlock);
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
	const mergedHeaders: Record<string, string> = {};
	if (tree.headers) {
		for (const [pgnKey, fieldKey] of Object.entries(PGN_HEADER_MAP)) {
			const val = tree.headers[fieldKey];
			if (val) mergedHeaders[pgnKey] = val;
		}
	}
	Object.assign(mergedHeaders, headers);

	for (const [key, value] of Object.entries(mergedHeaders)) {
		headerLines.push(`[${key} "${value}"]`);
	}
	if (root && root.fen !== STARTING_FEN) {
		headerLines.push('[SetUp "1"]');
		headerLines.push(`[FEN "${root.fen}"]`);
	}

	const { isBlackTurn, fullmove } = parseFenClock(root?.fen ?? STARTING_FEN);
	const bodyParts: string[] = [];
	const rootComment = serializeCommentBlock(root?.commentLabel, root?.comment, root?.clock);
	if (rootComment) {
		bodyParts.push(rootComment);
	}
	if (root && root.childrenIds[0]) {
		bodyParts.push(serializeLine(tree, root.childrenIds[0], true, isBlackTurn, fullmove));
	}
	bodyParts.push('*');

	const body = bodyParts.filter(Boolean).join(' ');
	return headerLines.length > 0 ? `${headerLines.join('\n')}\n\n${body}` : body;
}
