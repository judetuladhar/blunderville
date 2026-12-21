export type Color = 'w' | 'b';
export type PieceSymbol = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export type PromotionPiece = 'q' | 'r' | 'b' | 'n';

export interface Piece {
	color: Color;
	type: PieceSymbol;
}

export type MoveGlyph = '!!' | '!' | '!?' | '?!' | '?' | '??';
export type EvalGlyph = '=' | '⩲' | '⩱' | '±' | '∓' | '+-' | '-+' | '∞';
export type NicheGlyph = '□' | '⨀' | '⇆' | '↑' | '→' | '∆';
export type AnyGlyph = MoveGlyph | EvalGlyph | NicheGlyph;
export type MoveTreeCondenseMode = 'open' | 'labels' | 'closed';

export type ArrowColor = 'green' | 'red' | 'blue' | 'yellow';

export interface BoardArrow {
	from: string;
	to: string;
	color: ArrowColor;
}

export interface SquareHighlight {
	square: string;
	color: ArrowColor;
}

export interface BoardAnnotations {
	arrows: BoardArrow[];
	highlights: SquareHighlight[];
}

export interface EngineArrow {
	from: string;
	to: string;
	scoreLabel?: string;
}

export interface PgnHeaders {
	white?: string;
	black?: string;
	whiteElo?: string;
	blackElo?: string;
	event?: string;
	date?: string;
	timeControl?: string;
	result?: string;
	termination?: string;
	eco?: string;
	opening?: string;
	site?: string;
	link?: string;
	chapterName?: string;
	chapterUrl?: string;
	orientation?: 'white' | 'black';
	extra?: Record<string, string>;
}

export interface ChessNode {
	id: string;
	parentId: string | null;
	san: string | null;
	uci: string | null;
	fen: string;
	ply: number;
	clock?: string;
	timestampTenths?: number;
	glyph?: MoveGlyph;
	evalGlyph?: EvalGlyph;
	nicheGlyph?: NicheGlyph;
	commentLabel?: string;
	comment?: string;
	annotations?: BoardAnnotations;
	childrenIds: string[];
}

export interface MoveTreeState {
	version: 1;
	rootId: string;
	activeNodeId: string;
	headers?: PgnHeaders;
	nodes: Record<string, ChessNode>;
}

export type FreeEditBrush = Piece | 'erase' | null;

export const STARTING_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export const EMPTY_ANNOTATIONS: BoardAnnotations = {
	arrows: [],
	highlights: []
};
