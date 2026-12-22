import { importPgn } from './pgn';
import type { StudyChapter } from '$lib/types/studies';

const MAX_CHAPTERS_PER_IMPORT = 64;

/**
 * Splits a multi-game PGN file into individual game PGN strings.
 */
export function splitMultiGamePgn(rawPgn: string): string[] {
	const lines = rawPgn.replace(/\r\n/g, '\n').split('\n');
	const games: string[] = [];
	let current: string[] = [];
	let sawMoves = false;
	let sawEventHeader = false;

	for (const line of lines) {
		const trimmed = line.trim();
		const isHeader = /^\[[A-Za-z0-9_]+\s+"[^"]*"\]$/.test(trimmed);
		const isEventHeader = /^\[Event\s+"/.test(trimmed);

		if ((isEventHeader && (sawMoves || sawEventHeader)) || (isHeader && sawMoves)) {
			const chunk = current.join('\n').trim();
			if (chunk) games.push(chunk);
			current = [line];
			sawMoves = false;
			sawEventHeader = isEventHeader;
			continue;
		}

		if (isEventHeader) {
			sawEventHeader = true;
		} else if (trimmed && !isHeader && !trimmed.startsWith(';')) {
			sawMoves = true;
		}

		current.push(line);
	}

	const last = current.join('\n').trim();
	if (last) games.push(last);
	return games;
}

function cleanFileStem(fileName?: string): string {
	if (!fileName) return '';
	return fileName.replace(/\.pgn$/i, '').replace(/[_-]+/g, ' ').trim().slice(0, 100);
}

function deriveChapterTitle(treeHeaders: ReturnType<typeof importPgn>['headers'], index: number): string {
	if (treeHeaders?.chapterName?.trim()) return treeHeaders.chapterName.trim().slice(0, 100);
	const w = treeHeaders?.white?.trim();
	const b = treeHeaders?.black?.trim();
	const validW = w && w !== '?' ? w : '';
	const validB = b && b !== '?' ? b : '';
	if (validW && validB) return `${validW} vs ${validB}`.slice(0, 100);
	if (validW || validB) return (validW || validB).slice(0, 100);
	if (treeHeaders?.event?.trim() && treeHeaders.event.trim() !== '?') {
		return treeHeaders.event.trim().slice(0, 100);
	}
	return `Chapter ${index + 1}`;
}

/**
 * Parses a single-game or multi-game PGN string into StudyChapter entries.
 */
export function parsePgnFileToChapters(
	rawPgn: string,
	fileName?: string
): { title: string; chapters: StudyChapter[] } {
	const chunks = splitMultiGamePgn(rawPgn).slice(0, MAX_CHAPTERS_PER_IMPORT);
	const chapters: StudyChapter[] = [];

	for (let i = 0; i < chunks.length; i += 1) {
		const tree = importPgn(chunks[i]);
		const root = tree.nodes[tree.rootId];
		if (Object.keys(tree.nodes).length <= 1 && (!root || root.fen === 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1') && !tree.headers?.white && !tree.headers?.event) {
			continue;
		}
		chapters.push({
			id: `ch_${crypto.randomUUID().replace(/-/g, '').slice(0, 10)}`,
			sortOrder: chapters.length,
			title: deriveChapterTitle(tree.headers, chapters.length),
			startingFen: root?.fen ?? 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
			moveTree: tree,
			coachNotes: ''
		});
	}

	const stem = cleanFileStem(fileName);
	const title =
		chapters.length === 1
			? chapters[0].title || stem || 'Imported PGN'
			: stem || (chapters.length > 0 ? `Imported PGN (${chapters.length} games)` : 'Imported PGN');

	return { title, chapters };
}
