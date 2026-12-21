import { Chess } from 'chess.js';
import { glyphToNag, parseNag, type GlyphMeta } from './glyphs';
import {
	createMoveTree,
	playMoveOnTree,
	setNodeAnnotations,
	setNodeComment,
	setNodeCommentLabel,
	setNodeEvalGlyph,
	setNodeGlyph,
	setNodeNicheGlyph
} from './moveTree';
import {
	STARTING_FEN,
	type ArrowColor,
	type BoardAnnotations,
	type BoardArrow,
	type ChessNode,
	type EvalGlyph,
	type MoveGlyph,
	type MoveTreeState,
	type NicheGlyph,
	type PgnHeaders,
	type SquareHighlight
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

const COLOR_CHAR_TO_ARROW: Record<string, ArrowColor> = {
	G: 'green',
	R: 'red',
	Y: 'yellow',
	B: 'blue'
};

const ARROW_TO_COLOR_CHAR: Record<ArrowColor, string> = {
	green: 'G',
	red: 'R',
	yellow: 'Y',
	blue: 'B'
};

function parseCommentAndLabel(raw: string): {
	label?: string;
	text: string;
	clock?: string;
	timestampTenths?: number;
	arrows: BoardArrow[];
	highlights: SquareHighlight[];
} {
	let cleaned = raw.trim();
	let clock: string | undefined;
	let timestampTenths: number | undefined;
	const arrows: BoardArrow[] = [];
	const highlights: SquareHighlight[] = [];

	cleaned = cleaned.replace(/\[%clk\s+([0-9]+:[0-9]{2}:[0-9]{2}(?:\.[0-9]+)?)\]/gi, (_m, val: string) => {
		clock = val.trim();
		return ' ';
	});

	cleaned = cleaned.replace(/\[%timestamp\s+(\d+)\]/gi, (_m, val: string) => {
		const parsed = Number.parseInt(val, 10);
		if (Number.isFinite(parsed)) timestampTenths = parsed;
		return ' ';
	});

	cleaned = cleaned.replace(/\[%cal\s+([^\]]+)\]/gi, (_m, body: string) => {
		for (const item of body.split(',')) {
			const m = /^([GRYB])([a-h][1-8])([a-h][1-8])$/i.exec(item.trim());
			if (m) {
				const color = COLOR_CHAR_TO_ARROW[m[1].toUpperCase()];
				if (color) arrows.push({ from: m[2].toLowerCase(), to: m[3].toLowerCase(), color });
			}
		}
		return ' ';
	});

	cleaned = cleaned.replace(/\[%csl\s+([^\]]+)\]/gi, (_m, body: string) => {
		for (const item of body.split(',')) {
			const m = /^([GRYB])([a-h][1-8])$/i.exec(item.trim());
			if (m) {
				const color = COLOR_CHAR_TO_ARROW[m[1].toUpperCase()];
				if (color) highlights.push({ square: m[2].toLowerCase(), color });
			}
		}
		return ' ';
	});

	cleaned = cleaned
		.replace(/\[%[a-zA-Z]+(?:\s+[^\]]*)?\]/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();

	const match = /^\[(?![%])([^\]]+)\]\s*(.*)$/.exec(cleaned);
	if (match) {
		return {
			label: match[1].trim(),
			text: match[2].trim(),
			clock,
			timestampTenths,
			arrows,
			highlights
		};
	}
	return { text: cleaned, clock, timestampTenths, arrows, highlights };
}

export function formatClockDisplay(raw: string): string {
	const match = /^(\d+):(\d{2}):(\d{2})(?:\.(\d+))?$/.exec(raw.trim());
	if (!match) return raw.trim();
	const hours = Number.parseInt(match[1], 10);
	const mins = Number.parseInt(match[2], 10);
	const secs = Number.parseInt(match[3], 10);
	const tenths = match[4];
	if (hours > 0) {
		return `${hours}:${match[2]}:${match[3]}`;
	}
	const totalSecs = mins * 60 + secs;
	if (totalSecs < 10 && tenths !== undefined) {
		return `${mins}:${match[3]}.${tenths[0]}`;
	}
	return `${mins}:${match[3]}`;
}

export function formatTimeControl(raw: string): string {
	const trimmed = raw.trim();
	const match = /^(\d+)(?:\+(\d+))?$/.exec(trimmed);
	if (!match) return trimmed;
	const baseSeconds = Number.parseInt(match[1], 10);
	const inc = match[2];
	const baseLabel =
		baseSeconds >= 60 && baseSeconds % 60 === 0
			? `${baseSeconds / 60}`
			: baseSeconds >= 60
				? `${(baseSeconds / 60).toFixed(1).replace(/\.0$/, '')}`
				: `${baseSeconds}s`;
	return inc !== undefined ? `${baseLabel}+${inc}` : `${baseLabel}+0`;
}

const PGN_HEADER_MAP: Record<string, Exclude<keyof PgnHeaders, 'extra' | 'orientation'>> = {
	White: 'white',
	Black: 'black',
	WhiteElo: 'whiteElo',
	BlackElo: 'blackElo',
	Event: 'event',
	Date: 'date',
	TimeControl: 'timeControl',
	Result: 'result',
	Termination: 'termination',
	ECO: 'eco',
	Opening: 'opening',
	Site: 'site',
	Link: 'link',
	ChapterName: 'chapterName',
	ChapterURL: 'chapterUrl'
};

export function importPgn(pgn: string): MoveTreeState {
	const headerRegex = /^\s*\[([A-Za-z0-9_]+)\s+"([^"]*)"\]\s*$/gm;
	let fenHeader = STARTING_FEN;
	const headers: PgnHeaders = {};
	const extraHeaders: Record<string, string> = {};
	let match: RegExpExecArray | null;
	let lastHeaderEnd = 0;

	while ((match = headerRegex.exec(pgn)) !== null) {
		const key = match[1];
		const val = match[2].trim();
		if (key === 'FEN' && val) {
			fenHeader = val;
		} else if (key === 'SetUp') {
			// Handled automatically via FEN
		} else if (key === 'Orientation' && val) {
			const lower = val.toLowerCase();
			if (lower === 'white' || lower === 'black') {
				headers.orientation = lower;
			}
		} else if (PGN_HEADER_MAP[key] && val && val !== '?') {
			headers[PGN_HEADER_MAP[key]] = val;
		} else if (val && val !== '?' && !PGN_HEADER_MAP[key]) {
			extraHeaders[key] = val;
		}
		lastHeaderEnd = headerRegex.lastIndex;
	}
	if (Object.keys(extraHeaders).length > 0) {
		headers.extra = extraHeaders;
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
				const currentTarget = tree.nodes[targetId];
				if (currentTarget && (parsed.clock || parsed.timestampTenths !== undefined)) {
					tree = {
						...tree,
						nodes: {
							...tree.nodes,
							[targetId]: {
								...currentTarget,
								...(parsed.clock ? { clock: parsed.clock } : {}),
								...(parsed.timestampTenths !== undefined
									? { timestampTenths: parsed.timestampTenths }
									: {})
							}
						}
					};
				}
				if (parsed.arrows.length > 0 || parsed.highlights.length > 0) {
					const existingAnn: BoardAnnotations = tree.nodes[targetId]?.annotations ?? {
						arrows: [],
						highlights: []
					};
					tree = setNodeAnnotations(tree, targetId, {
						arrows: [...existingAnn.arrows, ...parsed.arrows],
						highlights: [...existingAnn.highlights, ...parsed.highlights]
					});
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

function serializeCommentBlock(node: ChessNode | undefined): string {
	if (!node) return '';
	const parts: string[] = [];
	if (node.clock) parts.push(`[%clk ${node.clock}]`);
	if (node.timestampTenths !== undefined) parts.push(`[%timestamp ${node.timestampTenths}]`);
	if (node.annotations?.highlights.length) {
		const csl = node.annotations.highlights
			.map((h) => `${ARROW_TO_COLOR_CHAR[h.color]}${h.square}`)
			.join(',');
		parts.push(`[%csl ${csl}]`);
	}
	if (node.annotations?.arrows.length) {
		const cal = node.annotations.arrows
			.map((a) => `${ARROW_TO_COLOR_CHAR[a.color]}${a.from}${a.to}`)
			.join(',');
		parts.push(`[%cal ${cal}]`);
	}
	if (node.commentLabel && node.comment) parts.push(`[${node.commentLabel}] ${node.comment}`);
	else if (node.commentLabel) parts.push(`[${node.commentLabel}]`);
	else if (node.comment) parts.push(node.comment);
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

		const commentBlock = serializeCommentBlock(node);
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
			if (typeof val === 'string' && val) mergedHeaders[pgnKey] = val;
		}
		if (tree.headers.orientation) {
			mergedHeaders.Orientation = tree.headers.orientation;
		}
		if (tree.headers.extra) {
			for (const [k, v] of Object.entries(tree.headers.extra)) {
				if (v && !mergedHeaders[k]) mergedHeaders[k] = v;
			}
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
	const rootComment = serializeCommentBlock(root);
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
