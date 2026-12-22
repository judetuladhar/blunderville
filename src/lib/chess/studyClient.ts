import { isEditableEventTarget } from '$lib/chess/boardGeometry';
import { isValidBoardFen } from '$lib/chess/fen';
import { createMoveTree } from '$lib/chess/moveTree';
import { exportPgn, importPgn } from '$lib/chess/pgn';
import { STARTING_FEN, type MoveTreeState } from '$lib/chess/types';
import type { SavedStudyDetail, SavedStudySummary, StudyChapter, StudyFolderItem } from '$lib/types/studies';

export function toStudySummary(study: SavedStudyDetail): SavedStudySummary {
	return {
		id: study.id,
		folderId: study.folderId,
		collectionIds: study.collectionIds,
		isRecent: study.isRecent,
		sourceClassroomId: study.sourceClassroomId,
		title: study.title,
		description: study.description,
		chapterCount: study.chapters.length,
		updatedAt: study.updatedAt
	};
}

export function handleAnalysisShortcut(
	event: KeyboardEvent,
	actions: {
		onSave: () => void;
		onFlip: () => void;
		onBack: () => void;
		onForward: () => void;
		onStart: () => void;
		onEnd: () => void;
	}
): void {
	if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
		event.preventDefault();
		actions.onSave();
		return;
	}
	if (event.metaKey || event.ctrlKey || event.altKey || isEditableEventTarget(event.target)) return;
	if (event.key === 'f' || event.key === 'F') actions.onFlip();
	else if (event.key === 'ArrowLeft') {
		event.preventDefault();
		actions.onBack();
	} else if (event.key === 'ArrowRight') {
		event.preventDefault();
		actions.onForward();
	} else if (event.key === 'Home') {
		event.preventDefault();
		actions.onStart();
	} else if (event.key === 'End') {
		event.preventDefault();
		actions.onEnd();
	}
}

export function buildScratchpadChapter(scratchpadTree: MoveTreeState): StudyChapter {
	return {
		id: `ch_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`,
		sortOrder: 0,
		title: 'Chapter 1',
		startingFen: scratchpadTree.nodes[scratchpadTree.rootId]?.fen ?? STARTING_FEN,
		moveTree: scratchpadTree
	};
}

export function buildAddedChapter(
	existingCount: number,
	title: string,
	mode: 'blank' | 'fen' | 'pgn',
	payload?: string
): StudyChapter {
	let tree = createMoveTree(STARTING_FEN);
	if (mode === 'fen' && payload && isValidBoardFen(payload)) tree = createMoveTree(payload);
	else if (mode === 'pgn' && payload) tree = importPgn(payload);
	return {
		id: `ch_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`,
		sortOrder: existingCount,
		title,
		startingFen: tree.nodes[tree.rootId]?.fen ?? STARTING_FEN,
		moveTree: tree
	};
}

export function reorderStudyChapters(
	chapters: StudyChapter[],
	chapterId: string,
	dir: -1 | 1
): StudyChapter[] | null {
	const idx = chapters.findIndex((c) => c.id === chapterId);
	const target = idx + dir;
	if (idx < 0 || target < 0 || target >= chapters.length) return null;
	const copy = [...chapters];
	[copy[idx], copy[target]] = [copy[target], copy[idx]];
	return copy.map((c, i) => ({ ...c, sortOrder: i }));
}

export function duplicateStudyChapter(
	chapters: StudyChapter[],
	chapterId: string
): { chapters: StudyChapter[]; newChapterId: string } | null {
	const src = chapters.find((c) => c.id === chapterId);
	if (!src) return null;
	const dup: StudyChapter = {
		...structuredClone(src),
		id: `ch_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`,
		title: `${src.title} (Copy)`
	};
	return {
		chapters: [...chapters, dup].map((c, i) => ({ ...c, sortOrder: i })),
		newChapterId: dup.id
	};
}

export async function saveStudyApi(study: SavedStudyDetail): Promise<{ study?: SavedStudyDetail; error?: string }> {
	try {
		const res = await fetch(`/api/studies/${encodeURIComponent(study.id)}`, {
			method: 'PUT',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({
				title: study.title,
				description: study.description,
				folderId: study.folderId,
				chapters: study.chapters
			})
		});
		const payload = (await res.json()) as { study?: SavedStudyDetail; message?: string };
		if (!res.ok || !payload.study) {
			return { error: payload.message ?? 'Could not save study.' };
		}
		return { study: payload.study };
	} catch {
		return { error: 'Network error while saving study.' };
	}
}

export async function createStudyApi(input: {
	title: string;
	folderId: string | null;
	chapters?: StudyChapter[];
}): Promise<{ study?: SavedStudyDetail; error?: string }> {
	try {
		const res = await fetch('/api/studies', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify(input)
		});
		const payload = (await res.json()) as { study?: SavedStudyDetail; message?: string };
		if (!res.ok || !payload.study) {
			return { error: payload.message ?? 'Could not create study.' };
		}
		return { study: payload.study };
	} catch {
		return { error: 'Network error while creating study.' };
	}
}

export async function upsertRecentStudyApi(
	recentId: string | null,
	tree: MoveTreeState
): Promise<SavedStudyDetail | null> {
	try {
		const title =
			tree.headers?.white && tree.headers?.black
				? `${tree.headers.white} vs ${tree.headers.black}`
				: deriveDefaultPgnTitle(tree);
		const res = await fetch('/api/studies/recent', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({
				id: recentId,
				title,
				chapters: [buildScratchpadChapter(tree)]
			})
		});
		if (!res.ok) return null;
		const payload = (await res.json()) as { study?: SavedStudyDetail };
		return payload.study ?? null;
	} catch {
		return null;
	}
}

export async function fetchStudyApi(id: string): Promise<{ study?: SavedStudyDetail; error?: string }> {
	try {
		const res = await fetch(`/api/studies/${encodeURIComponent(id)}`);
		const payload = (await res.json()) as { study?: SavedStudyDetail; message?: string };
		if (!res.ok || !payload.study) {
			return { error: payload.message ?? 'Could not load study.' };
		}
		return { study: payload.study };
	} catch {
		return { error: 'Network error while loading study.' };
	}
}

export async function deleteStudyApi(id: string): Promise<boolean> {
	try {
		const res = await fetch(`/api/studies/${encodeURIComponent(id)}`, { method: 'DELETE' });
		return res.ok;
	} catch {
		return false;
	}
}

export async function createFolderApi(name: string): Promise<StudyFolderItem | null> {
	const res = await fetch('/api/study-folders', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ name })
	});
	const payload = (await res.json()) as { folder?: StudyFolderItem };
	return res.ok && payload.folder ? payload.folder : null;
}

export async function renameFolderApi(id: string, name: string): Promise<StudyFolderItem | null> {
	const res = await fetch('/api/study-folders', {
		method: 'PATCH',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ id, name })
	});
	const payload = (await res.json()) as { folder?: StudyFolderItem };
	return res.ok && payload.folder ? payload.folder : null;
}

export async function deleteFolderApi(id: string): Promise<boolean> {
	const res = await fetch('/api/study-folders', {
		method: 'DELETE',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ id })
	});
	return res.ok;
}

export function deriveDefaultPgnTitle(tree: MoveTreeState): string {
	const moves: string[] = [];
	let cur = tree.nodes[tree.rootId];
	while (cur && cur.childrenIds.length > 0 && moves.length < 4) {
		const next = tree.nodes[cur.childrenIds[0]];
		if (!next || !next.san) break;
		moves.push(next.san);
		cur = next;
	}
	if (moves.length >= 2) {
		const paired = moves
			.map((san, idx) => (idx % 2 === 0 ? `${Math.floor(idx / 2) + 1}. ${san}` : san))
			.join(' ');
		return `Analysis: ${paired}`;
	}
	return `Saved PGN ${new Date().toISOString().slice(0, 10)}`;
}

export function downloadStudyAsPgn(study: SavedStudyDetail): void {
	if (typeof document === 'undefined') return;
	const pgnText = study.chapters
		.map((ch) => {
			const header = `[Event "${study.title.replace(/"/g, "'")} - ${ch.title.replace(/"/g, "'")}"]`;
			return `${header}\n${exportPgn(ch.moveTree)}`;
		})
		.join('\n\n');
	const blob = new Blob([pgnText], { type: 'application/x-chess-pgn;charset=utf-8' });
	const url = URL.createObjectURL(blob);
	const anchor = document.createElement('a');
	anchor.href = url;
	anchor.download = `${study.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'study'}.pgn`;
	document.body.appendChild(anchor);
	anchor.click();
	anchor.remove();
	URL.revokeObjectURL(url);
}
