export type SqlBool = 0 | 1;

export type FriendshipStatus = 'pending' | 'accepted';
export type RatingPlatform = 'chesscom' | 'lichess';
export type ClassroomVisibility = 'invite_only' | 'public';
export type ClassroomStatus = 'draft' | 'live' | 'ended';
export type InviteStatus = 'pending' | 'accepted' | 'dismissed';
export type RoomRole = 'coach' | 'student';
export type HomeworkSourceType =
	| 'youtube'
	| 'lichess_study'
	| 'google_doc'
	| 'blunderville_game'
	| 'external';

export type ConnectionRequestKind = 'friend' | 'coach_student';
export type ConnectionRequestStatus = 'pending' | 'accepted' | 'declined';

export type MoveAnimationMode = 'glide' | 'instant';
export type NotationStyle = 'letter' | 'figurine';
export type BoardThemeId = 'paper' | 'brown' | 'green' | 'slate';
export type BoardTextureId = 'clean' | 'wood' | 'marble';
export type PieceSetId = 'cburnett' | 'merida' | 'alpha';
export type BgMoodId = 'warm' | 'slate' | 'studio';
export type BgTextureId = 'paper' | 'clean' | 'wood' | 'marble';

export const MIN_BOARD_SIZE = 360;
export const MAX_BOARD_SIZE = 680;
export const DEFAULT_BOARD_SIZE = 540;

export function clampBoardSize(raw: unknown): number {
	if (typeof raw !== 'number' || !Number.isFinite(raw)) {
		return DEFAULT_BOARD_SIZE;
	}
	return Math.min(MAX_BOARD_SIZE, Math.max(MIN_BOARD_SIZE, Math.round(raw)));
}

export function isValidHexColor(raw: unknown): raw is string {
	return typeof raw === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.trim());
}

export interface ThemePrefs {
	mode?: 'light' | 'dark';
	boardPalette?: string;
	pieceSet?: PieceSetId;
	moveAnimation?: MoveAnimationMode;
	notationStyle?: NotationStyle;
	boardTheme?: BoardThemeId;
	boardLightColor?: string;
	boardDarkColor?: string;
	boardTexture?: BoardTextureId;
	bgMood?: BgMoodId;
	bgColor?: string;
	bgTexture?: BgTextureId;
	boardSize?: number;
	soundEnabled?: boolean;
}

export const DEFAULT_THEME_PREFS: ThemePrefs = {
	mode: 'light'
};

export type StudentMoveVisibility = 'full' | 'played_only' | 'hidden';
export type HostAccessPreset = 'lock_all' | 'standard' | 'unlock_all';

export interface ClassroomSettings {
	followCoachDefault: boolean;
	allowNameEdit: boolean;
	guestCanMove: boolean;
	freeEditMode: boolean;
	allowStudentFreeEdit: boolean;
	chatMuted: boolean;
	studentMoveVisibility: StudentMoveVisibility;
	allowStudentMoves: boolean;
	allowStudentNotations: boolean;
	allowEngineEval: boolean;
	allowOpeningsDb: boolean;
	roomLocked: boolean;
}

export const DEFAULT_CLASSROOM_SETTINGS: ClassroomSettings = {
	followCoachDefault: true,
	allowNameEdit: false,
	guestCanMove: true,
	freeEditMode: false,
	allowStudentFreeEdit: false,
	chatMuted: false,
	studentMoveVisibility: 'played_only',
	allowStudentMoves: true,
	allowStudentNotations: true,
	allowEngineEval: false,
	allowOpeningsDb: true,
	roomLocked: false
};

export function getHostAccessPresetSettings(preset: HostAccessPreset): ClassroomSettings {
	if (preset === 'lock_all') {
		return {
			...DEFAULT_CLASSROOM_SETTINGS,
			allowStudentMoves: false,
			allowStudentFreeEdit: false,
			allowStudentNotations: false,
			allowEngineEval: false,
			allowOpeningsDb: false,
			studentMoveVisibility: 'played_only',
			chatMuted: true,
			guestCanMove: false
		};
	}
	if (preset === 'unlock_all') {
		return {
			...DEFAULT_CLASSROOM_SETTINGS,
			allowStudentMoves: true,
			allowStudentFreeEdit: true,
			allowStudentNotations: true,
			allowEngineEval: true,
			allowOpeningsDb: true,
			studentMoveVisibility: 'full',
			chatMuted: false,
			guestCanMove: true
		};
	}
	return { ...DEFAULT_CLASSROOM_SETTINGS };
}

/**
 * Parses serialized `classrooms.settings_json` safely and backfills defaults
 * including legacy `showWrittenMoves` booleans.
 */
export function parseClassroomSettings(rawJson: string | null | undefined): ClassroomSettings {
	let parsed: Record<string, unknown> = {};
	if (rawJson && rawJson.trim()) {
		try {
			const candidate = JSON.parse(rawJson);
			if (candidate && typeof candidate === 'object' && !Array.isArray(candidate)) {
				parsed = candidate as Record<string, unknown>;
			}
		} catch {
			parsed = {};
		}
	}

	let studentMoveVisibility: StudentMoveVisibility = DEFAULT_CLASSROOM_SETTINGS.studentMoveVisibility;
	if (
		parsed.studentMoveVisibility === 'full' ||
		parsed.studentMoveVisibility === 'played_only' ||
		parsed.studentMoveVisibility === 'hidden'
	) {
		studentMoveVisibility = parsed.studentMoveVisibility;
	} else if (typeof parsed.showWrittenMoves === 'boolean') {
		studentMoveVisibility = parsed.showWrittenMoves ? 'full' : 'hidden';
	}

	return {
		followCoachDefault:
			typeof parsed.followCoachDefault === 'boolean'
				? parsed.followCoachDefault
				: DEFAULT_CLASSROOM_SETTINGS.followCoachDefault,
		allowNameEdit:
			typeof parsed.allowNameEdit === 'boolean'
				? parsed.allowNameEdit
				: DEFAULT_CLASSROOM_SETTINGS.allowNameEdit,
		guestCanMove:
			typeof parsed.guestCanMove === 'boolean'
				? parsed.guestCanMove
				: DEFAULT_CLASSROOM_SETTINGS.guestCanMove,
		freeEditMode:
			typeof parsed.freeEditMode === 'boolean'
				? parsed.freeEditMode
				: DEFAULT_CLASSROOM_SETTINGS.freeEditMode,
		allowStudentFreeEdit:
			typeof parsed.allowStudentFreeEdit === 'boolean'
				? parsed.allowStudentFreeEdit
				: DEFAULT_CLASSROOM_SETTINGS.allowStudentFreeEdit,
		chatMuted:
			typeof parsed.chatMuted === 'boolean'
				? parsed.chatMuted
				: DEFAULT_CLASSROOM_SETTINGS.chatMuted,
		studentMoveVisibility,
		allowStudentMoves:
			typeof parsed.allowStudentMoves === 'boolean'
				? parsed.allowStudentMoves
				: DEFAULT_CLASSROOM_SETTINGS.allowStudentMoves,
		allowStudentNotations:
			typeof parsed.allowStudentNotations === 'boolean'
				? parsed.allowStudentNotations
				: DEFAULT_CLASSROOM_SETTINGS.allowStudentNotations,
		allowEngineEval:
			typeof parsed.allowEngineEval === 'boolean'
				? parsed.allowEngineEval
				: DEFAULT_CLASSROOM_SETTINGS.allowEngineEval,
		allowOpeningsDb:
			typeof parsed.allowOpeningsDb === 'boolean'
				? parsed.allowOpeningsDb
				: DEFAULT_CLASSROOM_SETTINGS.allowOpeningsDb,
		roomLocked:
			typeof parsed.roomLocked === 'boolean'
				? parsed.roomLocked
				: DEFAULT_CLASSROOM_SETTINGS.roomLocked
	};
}

export interface ChessTempoRatings {
	rapid?: number;
	blitz?: number;
	bullet?: number;
	puzzle?: number;
}

export function parseChessTempoRatings(rawJson: string | null | undefined): ChessTempoRatings {
	if (!rawJson || !rawJson.trim()) return {};
	try {
		const parsed = JSON.parse(rawJson) as Record<string, unknown>;
		if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
		const out: ChessTempoRatings = {};
		for (const key of ['rapid', 'blitz', 'bullet', 'puzzle'] as const) {
			const val = parsed[key];
			if (typeof val === 'number' && Number.isFinite(val)) {
				const rounded = Math.round(val);
				if (rounded >= 100 && rounded <= 4000) {
					out[key] = rounded;
				}
			}
		}
		return out;
	} catch {
		return {};
	}
}

export interface UserRow {
	id: string;
	username: string;
	display_name: string;
	password_hash: string;
	connect_code: string | null;
	is_admin: SqlBool;
	is_coach: SqlBool;
	is_student: SqlBool;
	parent_email: string | null;
	chesscom_username: string | null;
	lichess_username: string | null;
	chesstempo_username?: string | null;
	chesstempo_ratings_json?: string;
	bio: string | null;
	self_reported_elo: number | null;
	cached_elo: number | null;
	recovery_key_hash?: string | null;
	kid_mode_enabled?: SqlBool;
	guardian_pin_hash?: string | null;
	theme_prefs_json: string;
	created_by_user_id: string | null;
	last_seen_at: string | null;
	created_at: string;
	updated_at: string;
}

export interface UserRoles {
	isAdmin: boolean;
	isCoach: boolean;
	isStudent: boolean;
}

export interface User {
	id: string;
	username: string;
	displayName: string;
	connectCode: string | null;
	roles: UserRoles;
	parentEmail: string | null;
	chesscomUsername: string | null;
	lichessUsername: string | null;
	chesstempoUsername: string | null;
	chesstempoRatings: ChessTempoRatings;
	bio: string | null;
	selfReportedElo: number | null;
	cachedElo: number | null;
	hasRecoveryKey: boolean;
	kidModeEnabled: boolean;
	hasGuardianPin: boolean;
	themePrefs: ThemePrefs;
	createdByUserId: string | null;
	lastSeenAt: string | null;
	createdAt: string;
	updatedAt: string;
}

export interface SessionRow {
	id: string;
	user_id: string;
	expires_at: number;
	created_at: string;
}

export interface CoachStudentRow {
	coach_id: string;
	student_id: string;
	coach_note: string | null;
	allow_password_reset: SqlBool;
	created_at: string;
}

export interface FriendshipRow {
	id: string;
	requester_id: string;
	addressee_id: string;
	status: FriendshipStatus;
	created_at: string;
	updated_at: string;
}

export interface ExternalRatingsCacheRow {
	user_id: string;
	platform: RatingPlatform;
	handle: string;
	current_ratings_json: string;
	history_json: string;
	fetched_at: string;
}

export interface ClassroomRow {
	id: string;
	coach_id: string;
	title: string;
	description: string;
	join_code: string | null;
	visibility: ClassroomVisibility;
	status: ClassroomStatus;
	active_chapter_id: string | null;
	settings_json: string;
	last_hosted_at: string | null;
	created_at: string;
	updated_at: string;
}

export interface ClassroomChapterRow {
	id: string;
	classroom_id: string;
	sort_order: number;
	title: string;
	starting_fen: string;
	move_tree_json: string;
	active_node_id: string | null;
	annotations_json: string;
	coach_notes: string;
	created_at: string;
	updated_at: string;
}

export interface ClassroomInviteRow {
	classroom_id: string;
	student_id: string;
	invited_by_coach_id: string;
	status: InviteStatus;
	created_at: string;
}

export interface ClassroomParticipantHistoryRow {
	classroom_id: string;
	user_id: string;
	role_in_room: RoomRole;
	first_joined_at: string;
	last_joined_at: string;
}

export interface HomeworkAssignmentRow {
	id: string;
	coach_id: string;
	student_id: string;
	slot_order: number;
	title: string;
	source_type: HomeworkSourceType;
	url: string;
	assigned_at: string;
	is_active: SqlBool;
	library_item_id: string | null;
	completed_at?: string | null;
	notes?: string;
}

export interface ConnectionRequestRow {
	id: string;
	requester_id: string;
	target_id: string;
	kind: ConnectionRequestKind;
	status: ConnectionRequestStatus;
	created_at: string;
	updated_at: string;
}

export interface StudyFolderRow {
	id: string;
	user_id: string;
	name: string;
	parent_folder_id: string | null;
	sort_order: number;
	created_at: string;
	updated_at: string;
}

export interface SavedStudyRow {
	id: string;
	user_id: string;
	folder_id: string | null;
	source_classroom_id: string | null;
	is_recent?: SqlBool;
	title: string;
	description: string;
	chapters_json: string;
	created_at: string;
	updated_at: string;
}

export interface CoachHomeworkLibraryRow {
	id: string;
	coach_id: string;
	student_id: string | null;
	title: string;
	source_type: HomeworkSourceType;
	url: string;
	notes: string;
	created_at: string;
}

export interface LessonNoteRow {
	classroom_id: string;
	user_id: string;
	content_md: string;
	updated_at: string;
}

export interface FavoritedGameRow {
	id: string;
	user_id: string;
	title: string;
	pgn_or_fen: string;
	source_url: string | null;
	created_at: string;
}
