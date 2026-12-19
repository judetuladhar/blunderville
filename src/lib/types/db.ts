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

export interface ThemePrefs {
	mode?: 'light' | 'dark';
	boardPalette?: string;
	pieceSet?: string;
}

export const DEFAULT_THEME_PREFS: ThemePrefs = {
	mode: 'light'
};

export interface ClassroomSettings {
	followCoachDefault: boolean;
	allowNameEdit: boolean;
	allowStudentMoves: boolean;
	allowStudentNotations: boolean;
	allowEngineEval: boolean;
	allowOpeningsDb: boolean;
}

export const DEFAULT_CLASSROOM_SETTINGS: ClassroomSettings = {
	followCoachDefault: true,
	allowNameEdit: true,
	allowStudentMoves: true,
	allowStudentNotations: true,
	allowEngineEval: false,
	allowOpeningsDb: true
};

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
	bio: string | null;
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
	bio: string | null;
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
