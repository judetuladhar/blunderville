import type { HomeworkSourceType } from './db';

export interface CoachLibraryItem {
	id: string;
	coachId: string;
	title: string;
	sourceType: HomeworkSourceType;
	url: string;
	notes: string;
	createdAt: string;
}

export interface CoachHomeworkAssignmentItem {
	id: string;
	coachId: string;
	studentId: string;
	studentDisplayName: string;
	studentUsername: string;
	slotOrder: number;
	title: string;
	sourceType: HomeworkSourceType;
	url: string;
	notes: string;
	isActive: boolean;
	completedAt: string | null;
	libraryItemId: string | null;
	assignedAt: string;
}

export interface StudentHomeworkItem {
	id: string;
	coachId: string;
	coachDisplayName: string;
	coachUsername: string;
	slotOrder: number;
	title: string;
	sourceType: HomeworkSourceType;
	url: string;
	notes: string;
	isActive: boolean;
	completedAt: string | null;
	assignedAt: string;
}

export interface HomeworkLinkedStudent {
	id: string;
	username: string;
	displayName: string;
}

export interface HomeworkWorkspacePayload {
	library: CoachLibraryItem[];
	coachAssignments: CoachHomeworkAssignmentItem[];
	linkedStudents: HomeworkLinkedStudent[];
	studentAssignments: StudentHomeworkItem[];
}

export function inferHomeworkSourceType(rawUrl: string): HomeworkSourceType {
	const trimmed = rawUrl.trim();
	if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
		return 'blunderville_game';
	}
	try {
		const host = new URL(trimmed).hostname.toLowerCase();
		if (host.includes('youtube.com') || host.includes('youtu.be')) return 'youtube';
		if (host.includes('lichess.org')) return 'lichess_study';
		if (host.includes('docs.google.com')) return 'google_doc';
	} catch {
		// Fall through to external
	}
	return 'external';
}
