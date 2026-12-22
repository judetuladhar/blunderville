import { isValidBoardFen } from '$lib/chess/fen';
import { createMoveTree } from '$lib/chess/moveTree';
import { STARTING_FEN, type MoveTreeState } from '$lib/chess/types';

export interface StudyChapter {
	id: string;
	sortOrder: number;
	title: string;
	startingFen: string;
	moveTree: MoveTreeState;
	coachNotes?: string;
}

export interface StudyFolderItem {
	id: string;
	name: string;
	sortOrder: number;
	itemCount?: number;
	updatedAt: string;
}

export interface SavedStudySummary {
	id: string;
	folderId: string | null;
	collectionIds: string[];
	isRecent: boolean;
	sourceClassroomId: string | null;
	title: string;
	description: string;
	chapterCount: number;
	updatedAt: string;
	previewFen?: string;
	eco?: string;
	players?: string;
}

export interface SavedStudyDetail {
	id: string;
	folderId: string | null;
	collectionIds: string[];
	isRecent: boolean;
	sourceClassroomId: string | null;
	title: string;
	description: string;
	chapters: StudyChapter[];
	updatedAt: string;
}

function normalizeMoveTree(raw: unknown, fallbackFen: string): MoveTreeState {
	if (!raw || typeof raw !== 'object') {
		return createMoveTree(fallbackFen);
	}
	const candidate = raw as Partial<MoveTreeState>;
	if (
		candidate.version !== 1 ||
		typeof candidate.rootId !== 'string' ||
		!candidate.nodes ||
		!candidate.nodes[candidate.rootId]
	) {
		return createMoveTree(fallbackFen);
	}
	const activeNodeId =
		typeof candidate.activeNodeId === 'string' && candidate.nodes[candidate.activeNodeId]
			? candidate.activeNodeId
			: candidate.rootId;
	return {
		version: 1,
		rootId: candidate.rootId,
		activeNodeId,
		...(candidate.headers ? { headers: candidate.headers } : {}),
		nodes: candidate.nodes
	};
}

export function createBlankStudyChapter(index = 0, title?: string): StudyChapter {
	return {
		id: `ch_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`,
		sortOrder: index,
		title: title?.trim() || `Chapter ${index + 1}`,
		startingFen: STARTING_FEN,
		moveTree: createMoveTree(STARTING_FEN)
	};
}

/**
 * Parses `saved_studies.chapters_json` safely, preserving full compatibility with
 * `cloneClassroomToStudy` output and guaranteeing at least 1 valid chapter.
 */
export function parseStudyChapters(rawJson: string | null | undefined): StudyChapter[] {
	let parsed: unknown[] = [];
	if (rawJson && rawJson.trim()) {
		try {
			const candidate = JSON.parse(rawJson);
			if (Array.isArray(candidate)) {
				parsed = candidate;
			}
		} catch {
			parsed = [];
		}
	}

	const chapters: StudyChapter[] = [];
	for (let i = 0; i < parsed.length; i += 1) {
		const item = parsed[i] as Partial<StudyChapter> | null | undefined;
		if (!item || typeof item !== 'object') continue;
		const startingFen =
			typeof item.startingFen === 'string' && isValidBoardFen(item.startingFen)
				? item.startingFen
				: STARTING_FEN;
		const id =
			typeof item.id === 'string' && item.id.trim()
				? item.id.trim()
				: `ch_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
		const title =
			typeof item.title === 'string' && item.title.trim()
				? item.title.trim().slice(0, 120)
				: `Chapter ${chapters.length + 1}`;
		const chapter: StudyChapter = {
			id,
			sortOrder: chapters.length,
			title,
			startingFen,
			moveTree: normalizeMoveTree(item.moveTree, startingFen)
		};
		if (typeof item.coachNotes === 'string' && item.coachNotes.trim()) {
			chapter.coachNotes = item.coachNotes;
		}
		chapters.push(chapter);
	}

	if (chapters.length === 0) {
		chapters.push(createBlankStudyChapter(0, 'Chapter 1'));
	}

	return chapters;
}
