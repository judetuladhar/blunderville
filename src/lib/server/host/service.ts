import { serializeChapterState } from '$lib/chess/chapter';
import { createMoveTree } from '$lib/chess/moveTree';
import { STARTING_FEN } from '$lib/chess/types';
import { recordParticipantHistory } from '$lib/server/dashboard/queries';
import { execute, nowIso, queryAll, queryFirst } from '$lib/server/db/client';
import {
	generateUniqueJoinCode,
	isValidJoinCode,
	normalizeJoinCode
} from '$lib/server/rooms/joinCode';
import {
	DEFAULT_CLASSROOM_SETTINGS,
	getHostAccessPresetSettings,
	parseClassroomSettings,
	type ClassroomRow,
	type ClassroomSettings,
	type ClassroomStatus,
	type ClassroomVisibility,
	type HostAccessPreset,
	type User
} from '$lib/types/db';

export interface HostChapterSummary {
	id: string;
	sortOrder: number;
	title: string;
}

export interface HostClassroomOption {
	id: string;
	title: string;
	description: string;
	joinCode: string | null;
	visibility: ClassroomVisibility;
	status: ClassroomStatus;
	settings: ClassroomSettings;
	chapters: HostChapterSummary[];
	lastHostedAt: string | null;
	updatedAt: string;
}

export interface InvitableStudent {
	id: string;
	username: string;
	displayName: string;
	relation: 'student' | 'friend';
}

export interface HostLaunchpadData {
	classrooms: HostClassroomOption[];
	students: InvitableStudent[];
	initialJoinCode: string;
	selectedClassroomId: string | null;
}

export interface LaunchClassroomInput {
	classroomId: string | null;
	title: string;
	description: string;
	visibility: ClassroomVisibility;
	joinCode: string;
	inviteStudentIds: string[];
	accessPreset?: HostAccessPreset | 'keep';
}

export interface LaunchClassroomResult {
	classroomId: string;
	joinCode: string;
	invitedCount: number;
}

export class HostLaunchError extends Error {
	readonly status: number;

	constructor(status: number, message: string) {
		super(message);
		this.name = 'HostLaunchError';
		this.status = status;
	}
}

export async function loadHostLaunchpadData(
	db: D1Database,
	coach: User,
	preselectId: string | null
): Promise<HostLaunchpadData> {
	const classroomRows = await queryAll<ClassroomRow>(
		db,
		`SELECT * FROM classrooms
		 WHERE coach_id = ?
		 ORDER BY COALESCE(last_hosted_at, updated_at) DESC`,
		[coach.id]
	);

	interface ChapterRow {
		id: string;
		classroom_id: string;
		sort_order: number;
		title: string;
	}
	const chapterRows =
		classroomRows.length > 0
			? await queryAll<ChapterRow>(
					db,
					`SELECT ch.id, ch.classroom_id, ch.sort_order, ch.title
					 FROM classroom_chapters ch
					 JOIN classrooms c ON c.id = ch.classroom_id
					 WHERE c.coach_id = ?
					 ORDER BY ch.sort_order ASC`,
					[coach.id]
				)
			: [];

	const chaptersByClassroom = new Map<string, HostChapterSummary[]>();
	for (const ch of chapterRows) {
		const list = chaptersByClassroom.get(ch.classroom_id) ?? [];
		list.push({ id: ch.id, sortOrder: ch.sort_order, title: ch.title });
		chaptersByClassroom.set(ch.classroom_id, list);
	}

	const classrooms: HostClassroomOption[] = classroomRows.map((row) => ({
		id: row.id,
		title: row.title,
		description: row.description,
		joinCode: row.join_code,
		visibility: row.visibility,
		status: row.status,
		settings: parseClassroomSettings(row.settings_json),
		chapters: chaptersByClassroom.get(row.id) ?? [],
		lastHostedAt: row.last_hosted_at,
		updatedAt: row.updated_at
	}));

	interface StudentRow {
		id: string;
		username: string;
		display_name: string;
	}

	const managedRows = await queryAll<StudentRow>(
		db,
		`SELECT u.id, u.username, u.display_name
		 FROM coach_students cs
		 JOIN users u ON u.id = cs.student_id
		 WHERE cs.coach_id = ?
		 ORDER BY u.display_name ASC`,
		[coach.id]
	);

	const friendRows = await queryAll<StudentRow>(
		db,
		`SELECT u.id, u.username, u.display_name
		 FROM friendships f
		 JOIN users u ON u.id = CASE
			WHEN f.requester_id = ? THEN f.addressee_id
			ELSE f.requester_id
		 END
		 WHERE (f.requester_id = ? OR f.addressee_id = ?)
		   AND f.status = 'accepted'
		   AND u.is_student = 1
		   AND u.id != ?
		 ORDER BY u.display_name ASC`,
		[coach.id, coach.id, coach.id, coach.id]
	);

	const studentMap = new Map<string, InvitableStudent>();
	for (const s of managedRows) {
		studentMap.set(s.id, {
			id: s.id,
			username: s.username,
			displayName: s.display_name,
			relation: 'student'
		});
	}
	for (const f of friendRows) {
		if (!studentMap.has(f.id)) {
			studentMap.set(f.id, {
				id: f.id,
				username: f.username,
				displayName: f.display_name,
				relation: 'friend'
			});
		}
	}

	const students = Array.from(studentMap.values()).sort((a, b) =>
		a.displayName.localeCompare(b.displayName)
	);

	const initialJoinCode = await generateUniqueJoinCode(db);
	const selectedClassroomId =
		preselectId && classrooms.some((c) => c.id === preselectId) ? preselectId : null;

	return {
		classrooms,
		students,
		initialJoinCode,
		selectedClassroomId
	};
}

export async function launchHostedClassroom(
	db: D1Database,
	actor: User,
	input: LaunchClassroomInput
): Promise<LaunchClassroomResult> {
	if (!actor.roles.isCoach && !actor.roles.isAdmin) {
		throw new HostLaunchError(403, 'Only coaches or administrators can host classrooms.');
	}

	const title = input.title.trim();
	if (!title || title.length > 120) {
		throw new HostLaunchError(400, 'Classroom title must be between 1 and 120 characters.');
	}

	const description = input.description.trim().slice(0, 500);
	const visibility: ClassroomVisibility =
		input.visibility === 'public' ? 'public' : 'invite_only';
	const joinCode = normalizeJoinCode(input.joinCode);
	if (!isValidJoinCode(joinCode)) {
		throw new HostLaunchError(
			400,
			'Join code must be 6 characters from the unambiguous code alphabet.'
		);
	}

	const now = nowIso();
	let classroomId = input.classroomId?.trim() || null;

	if (classroomId) {
		const existing = await queryFirst<ClassroomRow>(
			db,
			`SELECT * FROM classrooms WHERE id = ?`,
			[classroomId]
		);
		if (!existing) {
			throw new HostLaunchError(404, 'Selected classroom could not be found.');
		}
		if (existing.coach_id !== actor.id && !actor.roles.isAdmin) {
			throw new HostLaunchError(403, 'You do not own this classroom.');
		}

		const collision = await queryFirst<{ id: string }>(
			db,
			`SELECT id FROM classrooms WHERE join_code = ? AND id != ?`,
			[joinCode, classroomId]
		);
		if (collision) {
			throw new HostLaunchError(
				409,
				'That join code is already in use by another classroom. Click Reroll for a fresh code.'
			);
		}

		const nextSettingsJson =
			input.accessPreset && input.accessPreset !== 'keep'
				? JSON.stringify(getHostAccessPresetSettings(input.accessPreset))
				: existing.settings_json;

		await execute(
			db,
			`UPDATE classrooms
			 SET title = ?, description = ?, visibility = ?, join_code = ?,
			     settings_json = ?, status = 'live', last_hosted_at = ?, updated_at = ?
			 WHERE id = ?`,
			[title, description, visibility, joinCode, nextSettingsJson, now, now, classroomId]
		);
	} else {
		const collision = await queryFirst<{ id: string }>(
			db,
			`SELECT id FROM classrooms WHERE join_code = ?`,
			[joinCode]
		);
		if (collision) {
			throw new HostLaunchError(
				409,
				'That join code is already in use by another classroom. Click Reroll for a fresh code.'
			);
		}

		classroomId = `cls_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
		const chapterId = `ch_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
		const initialChapter = serializeChapterState(createMoveTree(STARTING_FEN));

		const initialSettings =
			input.accessPreset && input.accessPreset !== 'keep'
				? getHostAccessPresetSettings(input.accessPreset)
				: DEFAULT_CLASSROOM_SETTINGS;

		await execute(
			db,
			`INSERT INTO classrooms (
				id, coach_id, title, description, join_code, visibility, status,
				active_chapter_id, settings_json, last_hosted_at, created_at, updated_at
			) VALUES (?, ?, ?, ?, ?, ?, 'live', ?, ?, ?, ?, ?)`,
			[
				classroomId,
				actor.id,
				title,
				description,
				joinCode,
				visibility,
				chapterId,
				JSON.stringify(initialSettings),
				now,
				now,
				now
			]
		);

		await execute(
			db,
			`INSERT INTO classroom_chapters (
				id, classroom_id, sort_order, title, starting_fen, move_tree_json,
				active_node_id, annotations_json, coach_notes, created_at, updated_at
			) VALUES (?, ?, 0, 'Chapter 1', ?, ?, ?, ?, '', ?, ?)`,
			[
				chapterId,
				classroomId,
				initialChapter.startingFen,
				initialChapter.moveTreeJson,
				initialChapter.activeNodeId,
				initialChapter.annotationsJson,
				now,
				now
			]
		);
	}

	const uniqueInviteeIds = Array.from(
		new Set(
			input.inviteStudentIds
				.map((id) => id.trim())
				.filter((id) => id.length > 0 && id !== actor.id)
		)
	);

	let invitedCount = 0;
	for (const studentId of uniqueInviteeIds) {
		const target = await queryFirst<{ id: string }>(db, `SELECT id FROM users WHERE id = ?`, [
			studentId
		]);
		if (!target) continue;

		await execute(
			db,
			`INSERT INTO classroom_invites (
				classroom_id, student_id, invited_by_coach_id, status, created_at
			) VALUES (?, ?, ?, 'pending', ?)
			ON CONFLICT(classroom_id, student_id) DO UPDATE SET
				invited_by_coach_id = excluded.invited_by_coach_id,
				status = 'pending',
				created_at = excluded.created_at`,
			[classroomId, studentId, actor.id, now]
		);
		invitedCount += 1;
	}

	await recordParticipantHistory(db, classroomId, actor.id, 'coach');

	return {
		classroomId,
		joinCode,
		invitedCount
	};
}
