import { isEditableEventTarget } from '$lib/chess/boardGeometry';
import { isValidBoardFen } from '$lib/chess/fen';
import { createMoveTree } from '$lib/chess/moveTree';
import { importPgn } from '$lib/chess/pgn';
import { STARTING_FEN, type MoveTreeState } from '$lib/chess/types';
import type { SavedStudyDetail, SavedStudySummary, StudyChapter, StudyFolderItem } from '$lib/types/studies';

export function toStudySummary(study: SavedStudyDetail): SavedStudySummary {
	return {
		id: study.id,
		folderId: study.folderId,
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
