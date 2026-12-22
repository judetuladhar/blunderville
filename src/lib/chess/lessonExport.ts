import { exportPgn } from './pgn';
import type { ChessNode, MoveTreeState } from './types';

export interface LessonExportChapter {
	title?: string;
	moveTree: MoveTreeState;
	coachNotes?: string;
}

function collectMainlineAnnotatedNodes(tree: MoveTreeState): ChessNode[] {
	const out: ChessNode[] = [];
	const root = tree.nodes[tree.rootId];
	if (root && (root.commentLabel || root.comment)) {
		out.push(root);
	}
	let cursorId: string | undefined = root?.childrenIds[0];
	while (cursorId) {
		const node: ChessNode | undefined = tree.nodes[cursorId];
		if (!node) break;
		if (node.commentLabel || node.comment || node.glyph) {
			out.push(node);
		}
		cursorId = node.childrenIds[0];
	}
	return out;
}

function formatMoveLabel(node: ChessNode): string {
	if (!node.san) return 'Start';
	const moveNum = Math.ceil(node.ply / 2);
	const prefix = node.ply % 2 === 1 ? `${moveNum}.` : `${moveNum}...`;
	return `${prefix} ${node.san}${node.glyph ?? ''}`;
}

export function buildLessonMarkdownBundle(opts: {
	title: string;
	chapters: LessonExportChapter[];
	lessonNotes?: string;
	includeCoachNotes?: boolean;
	exportedDate?: string;
}): string {
	const dateStr = opts.exportedDate ?? new Date().toISOString().slice(0, 10);
	const lines: string[] = [`# ${opts.title}`, '', `_Exported from Blunderville on ${dateStr}_`];

	if (opts.lessonNotes?.trim()) {
		lines.push('', '## Lesson Notes', '', opts.lessonNotes.trim());
	}

	opts.chapters.forEach((chapter, idx) => {
		const heading = chapter.title?.trim() || `Chapter ${idx + 1}`;
		const h = chapter.moveTree.headers;
		lines.push('', `## ${heading}`);

		const metaParts: string[] = [];
		if (h?.white || h?.black) metaParts.push(`Players: ${h.white ?? 'White'} vs ${h.black ?? 'Black'}`);
		if (h?.event) metaParts.push(`Event: ${h.event}`);
		if (h?.eco) metaParts.push(`ECO: ${h.eco}`);
		if (metaParts.length > 0) {
			lines.push('', metaParts.join(' | '));
		}

		const annotated = collectMainlineAnnotatedNodes(chapter.moveTree);
		if (annotated.length > 0) {
			lines.push('', '### Key Annotations', '');
			for (const node of annotated) {
				const moveTag = formatMoveLabel(node);
				const labelPart = node.commentLabel ? `[${node.commentLabel}] ` : '';
				const commentPart = node.comment ?? '';
				lines.push(`- **${moveTag}**: ${labelPart}${commentPart}`.trim());
			}
		}

		if (opts.includeCoachNotes && chapter.coachNotes?.trim()) {
			lines.push('', '### Coach Notes', '', chapter.coachNotes.trim());
		}

		lines.push('', '```pgn', exportPgn(chapter.moveTree), '```');
	});

	return `${lines.join('\n')}\n`;
}

export function downloadTextFile(filename: string, content: string, mime: string): void {
	if (typeof document === 'undefined') return;
	const blob = new Blob([content], { type: mime });
	const url = URL.createObjectURL(blob);
	const anchor = document.createElement('a');
	anchor.href = url;
	anchor.download = filename;
	anchor.click();
	URL.revokeObjectURL(url);
}

export function exportPgnFile(tree: MoveTreeState, filenameBase: string): void {
	downloadTextFile(`${filenameBase}.pgn`, `${exportPgn(tree)}\n`, 'application/x-chess-pgn;charset=utf-8');
}

export function exportLessonMarkdownFile(opts: {
	title: string;
	chapters: LessonExportChapter[];
	lessonNotes?: string;
	includeCoachNotes?: boolean;
	filenameBase: string;
}): void {
	const md = buildLessonMarkdownBundle(opts);
	downloadTextFile(`${opts.filenameBase}.md`, md, 'text/markdown;charset=utf-8');
}
