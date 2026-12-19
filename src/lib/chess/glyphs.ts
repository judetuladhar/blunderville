import type { AnyGlyph, EvalGlyph, MoveGlyph, NicheGlyph } from './types';

export type GlyphCategory = 'move' | 'eval' | 'niche';

export interface GlyphMeta<T extends string = AnyGlyph> {
	symbol: T;
	category: GlyphCategory;
	nag: string;
	label: string;
	bgHex: string;
	textHex: string;
}

export const MOVE_GLYPHS: readonly GlyphMeta<MoveGlyph>[] = [
	{ symbol: '!!', category: 'move', nag: '$3', label: 'Brilliant move', bgHex: '#1BADA6', textHex: '#FFFFFF' },
	{ symbol: '!', category: 'move', nag: '$1', label: 'Good move', bgHex: '#2E7D5B', textHex: '#FFFFFF' },
	{ symbol: '!?', category: 'move', nag: '$5', label: 'Interesting move', bgHex: '#2D6CDF', textHex: '#FFFFFF' },
	{ symbol: '?!', category: 'move', nag: '$6', label: 'Dubious move', bgHex: '#D99B26', textHex: '#1E1B18' },
	{ symbol: '?', category: 'move', nag: '$2', label: 'Mistake', bgHex: '#D97706', textHex: '#FFFFFF' },
	{ symbol: '??', category: 'move', nag: '$4', label: 'Blunder', bgHex: '#C83E3B', textHex: '#FFFFFF' }
];

export const EVAL_GLYPHS: readonly GlyphMeta<EvalGlyph>[] = [
	{ symbol: '=', category: 'eval', nag: '$10', label: 'Equal position', bgHex: '#5C544B', textHex: '#FFFFFF' },
	{ symbol: '⩲', category: 'eval', nag: '$14', label: 'White is slightly better', bgHex: '#5B2C83', textHex: '#FFFFFF' },
	{ symbol: '⩱', category: 'eval', nag: '$15', label: 'Black is slightly better', bgHex: '#5B2C83', textHex: '#FFFFFF' },
	{ symbol: '±', category: 'eval', nag: '$16', label: 'White is clearly better', bgHex: '#2E7D5B', textHex: '#FFFFFF' },
	{ symbol: '∓', category: 'eval', nag: '$17', label: 'Black is clearly better', bgHex: '#2E7D5B', textHex: '#FFFFFF' },
	{ symbol: '+-', category: 'eval', nag: '$18', label: 'White is winning', bgHex: '#1BADA6', textHex: '#FFFFFF' },
	{ symbol: '-+', category: 'eval', nag: '$19', label: 'Black is winning', bgHex: '#C83E3B', textHex: '#FFFFFF' },
	{ symbol: '∞', category: 'eval', nag: '$13', label: 'Unclear position', bgHex: '#2D6CDF', textHex: '#FFFFFF' }
];

export const NICHE_GLYPHS: readonly GlyphMeta<NicheGlyph>[] = [
	{ symbol: '□', category: 'niche', nag: '$7', label: 'Only move', bgHex: '#5B2C83', textHex: '#FFFFFF' },
	{ symbol: '⨀', category: 'niche', nag: '$22', label: 'Zugzwang', bgHex: '#5B2C83', textHex: '#FFFFFF' },
	{ symbol: '⇆', category: 'niche', nag: '$132', label: 'With counterplay', bgHex: '#2D6CDF', textHex: '#FFFFFF' },
	{ symbol: '↑', category: 'niche', nag: '$36', label: 'With initiative', bgHex: '#2E7D5B', textHex: '#FFFFFF' },
	{ symbol: '→', category: 'niche', nag: '$40', label: 'With attack', bgHex: '#C83E3B', textHex: '#FFFFFF' },
	{ symbol: '∆', category: 'niche', nag: '$140', label: 'With the idea', bgHex: '#D99B26', textHex: '#1E1B18' }
];

const ALL_GLYPHS: readonly GlyphMeta[] = [...MOVE_GLYPHS, ...EVAL_GLYPHS, ...NICHE_GLYPHS];
const BY_SYMBOL = new Map<string, GlyphMeta>(ALL_GLYPHS.map((g) => [g.symbol, g]));
const BY_NAG = new Map<string, GlyphMeta>(ALL_GLYPHS.map((g) => [g.nag, g]));

export function getGlyphMeta(symbol: string | undefined | null): GlyphMeta | null {
	if (!symbol) return null;
	return BY_SYMBOL.get(symbol) ?? null;
}

export function parseNag(nag: string): GlyphMeta | null {
	return BY_NAG.get(nag) ?? null;
}

export function glyphToNag(symbol: AnyGlyph): string {
	return BY_SYMBOL.get(symbol)?.nag ?? '';
}
