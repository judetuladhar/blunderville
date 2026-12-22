import type {
	ClassroomHistoryItem,
	CoachClassroomSummary,
	CoachHomeworkSummary,
	DashboardWorkspaceSnapshot,
	FriendsSummary,
	PendingInvite
} from '$lib/server/dashboard/queries';
import { DEFAULT_THEME_PREFS, type HomeworkAssignmentRow, type User } from '$lib/types/db';
import type { UserStreakState } from '$lib/types/streaks';

export type DemoDashboardPersona = 'emily' | 'adi';

export interface DemoDashboardFixture {
	persona: DemoDashboardPersona;
	activeRole: 'coach' | 'student';
	user: User;
	streak: UserStreakState;
	freezeNote?: string;
	friends: FriendsSummary;
	invites: PendingInvite[];
	studentHistory: ClassroomHistoryItem[];
	coachClassrooms: CoachClassroomSummary[];
	studentHomework: {
		items: HomeworkAssignmentRow[];
		totalActiveCount: number;
	};
	coachHomeworkSummary: CoachHomeworkSummary;
	workspaceSnapshot: DashboardWorkspaceSnapshot;
}

const NOW_ISO = '2026-12-21T18:00:00.000Z';

const COACH_EMILY_USER: User = {
	id: 'demo_user_emily',
	username: 'coach_emily',
	displayName: 'Coach Emily',
	connectCode: 'BVEMILY8',
	roles: { isAdmin: false, isCoach: true, isStudent: false },
	parentEmail: null,
	chesscomUsername: 'coach_emily_demo',
	lichessUsername: 'emily_chess_demo',
	chesstempoUsername: 'emily_tactics_demo',
	chesstempoRatings: { rapid: 2240, blitz: 2190, puzzle: 2480 },
	bio: 'FIDE-inspired club coach teaching tactical motifs, endgames, and tournament review.',
	selfReportedElo: 2240,
	cachedElo: 2240,
	hasRecoveryKey: true,
	kidModeEnabled: false,
	hasGuardianPin: false,
	themePrefs: DEFAULT_THEME_PREFS,
	createdByUserId: null,
	lastSeenAt: NOW_ISO,
	createdAt: '2026-01-15T12:00:00.000Z',
	updatedAt: NOW_ISO
};

const STUDENT_ADI_USER: User = {
	id: 'demo_user_adi',
	username: 'adi',
	displayName: 'Adi',
	connectCode: 'BVADI420',
	roles: { isAdmin: false, isCoach: false, isStudent: true },
	parentEmail: 'parent@example.com',
	chesscomUsername: 'adi_knights',
	lichessUsername: 'adi_rapid',
	chesstempoUsername: null,
	chesstempoRatings: {},
	bio: 'Working on Morphy sacrifices, rook endgames, and daily tactics.',
	selfReportedElo: 1420,
	cachedElo: 1465,
	hasRecoveryKey: true,
	kidModeEnabled: true,
	hasGuardianPin: true,
	themePrefs: DEFAULT_THEME_PREFS,
	createdByUserId: 'demo_user_emily',
	lastSeenAt: NOW_ISO,
	createdAt: '2026-06-01T12:00:00.000Z',
	updatedAt: NOW_ISO
};

export const DEMO_DASHBOARD_PROFILES: Record<DemoDashboardPersona, DemoDashboardFixture> = {
	emily: {
		persona: 'emily',
		activeRole: 'coach',
		user: COACH_EMILY_USER,
		streak: {
			currentStreak: 64,
			longestStreak: 64,
			lastActiveDate: '2026-12-21',
			streakFreezes: 3,
			puzzleStreak: 28,
			longestPuzzleStreak: 28,
			lastPuzzleSolvedDate: '2026-12-21',
			solvedToday: true
		},
		friends: {
			totalCount: 5,
			onlineCount: 3,
			coachStudentConnectionCount: 4,
			managedStudentCount: 4,
			pendingRequestCount: 1,
			items: [
				{
					id: 'demo_user_adi',
					username: 'adi',
					displayName: 'Adi',
					isCoach: false,
					isStudent: true,
					online: true,
					lastSeenAt: NOW_ISO
				},
				{
					id: 'demo_f_maya',
					username: 'maya_tactics',
					displayName: 'Maya',
					isCoach: false,
					isStudent: true,
					online: true,
					lastSeenAt: NOW_ISO
				},
				{
					id: 'demo_f_liam',
					username: 'liam_endgames',
					displayName: 'Liam',
					isCoach: false,
					isStudent: true,
					online: true,
					lastSeenAt: NOW_ISO
				},
				{
					id: 'demo_f_priya',
					username: 'priya_k',
					displayName: 'Priya',
					isCoach: false,
					isStudent: true,
					online: false,
					lastSeenAt: '2026-12-20T14:00:00.000Z'
				},
				{
					id: 'demo_f_noah',
					username: 'noah_blitz',
					displayName: 'Noah',
					isCoach: true,
					isStudent: false,
					online: false,
					lastSeenAt: '2026-12-19T10:00:00.000Z'
				}
			]
		},
		invites: [],
		studentHistory: [],
		coachClassrooms: [
			{
				id: 'demo_room_opera',
				title: "Morphy's Opera Game & Fortress",
				description: 'Live tactical lesson paused at 7. Qb3 with Played-Only mode.',
				joinCode: 'OPERA1',
				visibility: 'public',
				status: 'live',
				lastHostedAt: NOW_ISO,
				updatedAt: NOW_ISO
			},
			{
				id: 'demo_room_lucena',
				title: 'Rook Endgames: Lucena & Philidor',
				description: 'Prepared 4-chapter endgame drill.',
				joinCode: 'ROOK88',
				visibility: 'invite_only',
				status: 'ended',
				lastHostedAt: '2026-12-19T18:00:00.000Z',
				updatedAt: '2026-12-19T18:00:00.000Z'
			}
		],
		studentHomework: { items: [], totalActiveCount: 0 },
		coachHomeworkSummary: {
			managedStudentCount: 4,
			assignedCount: 9,
			libraryCount: 14
		},
		workspaceSnapshot: {
			savedStudiesCount: 14,
			ratingHighlight: {
				platform: 'Lichess / ChessTempo',
				label: 'Puzzle',
				rating: 2480,
				secondaryLabel: 'Rapid',
				secondaryRating: 2240
			}
		}
	},
	adi: {
		persona: 'adi',
		activeRole: 'student',
		user: STUDENT_ADI_USER,
		streak: {
			currentStreak: 14,
			longestStreak: 19,
			lastActiveDate: '2026-12-21',
			streakFreezes: 1,
			puzzleStreak: 6,
			longestPuzzleStreak: 9,
			lastPuzzleSolvedDate: '2026-12-20',
			solvedToday: false
		},
		freezeNote: 'Freeze used yesterday: streak saved',
		friends: {
			totalCount: 4,
			onlineCount: 2,
			coachStudentConnectionCount: 1,
			managedStudentCount: 0,
			pendingRequestCount: 0,
			items: [
				{
					id: 'demo_user_emily',
					username: 'coach_emily',
					displayName: 'Coach Emily',
					isCoach: true,
					isStudent: false,
					online: true,
					lastSeenAt: NOW_ISO
				},
				{
					id: 'demo_f_leo',
					username: 'leo_gambit',
					displayName: 'Leo',
					isCoach: false,
					isStudent: true,
					online: true,
					lastSeenAt: NOW_ISO
				},
				{
					id: 'demo_f_sara',
					username: 'sara_checkmate',
					displayName: 'Sara',
					isCoach: false,
					isStudent: true,
					online: false,
					lastSeenAt: '2026-12-20T19:00:00.000Z'
				},
				{
					id: 'demo_f_lucas',
					username: 'lucas_puzzles',
					displayName: 'Lucas',
					isCoach: false,
					isStudent: true,
					online: false,
					lastSeenAt: '2026-12-18T11:00:00.000Z'
				}
			]
		},
		invites: [
			{
				classroomId: 'demo_room_opera',
				title: "Morphy's Opera Game & Fortress",
				joinCode: 'OPERA1',
				coachDisplayName: 'Coach Emily',
				createdAt: NOW_ISO
			}
		],
		studentHistory: [
			{
				classroomId: 'demo_room_opera',
				title: "Morphy's Opera Game & Fortress",
				description: 'Paused at 7. Qb3 — find the double attack!',
				joinCode: 'OPERA1',
				status: 'live',
				coachDisplayName: 'Coach Emily',
				roleInRoom: 'student',
				lastJoinedAt: NOW_ISO
			},
			{
				classroomId: 'demo_room_lucena',
				title: 'Wrong-Bishop & h-Pawn Fortress',
				description: 'Endgame drawing technique review.',
				joinCode: 'FORTR2',
				status: 'ended',
				coachDisplayName: 'Coach Emily',
				roleInRoom: 'student',
				lastJoinedAt: '2026-12-19T18:00:00.000Z'
			}
		],
		coachClassrooms: [],
		studentHomework: {
			totalActiveCount: 3,
			items: [
				{
					id: 'demo_hw_1',
					coach_id: 'demo_user_emily',
					student_id: 'demo_user_adi',
					slot_order: 1,
					title: 'Review Opera Game (1858)',
					source_type: 'blunderville_game',
					url: '/demo',
					assigned_at: NOW_ISO,
					is_active: 1,
					library_item_id: null
				},
				{
					id: 'demo_hw_2',
					coach_id: 'demo_user_emily',
					student_id: 'demo_user_adi',
					slot_order: 2,
					title: 'Wrong-Bishop Fortress Drill',
					source_type: 'lichess_study',
					url: '/demo',
					assigned_at: NOW_ISO,
					is_active: 1,
					library_item_id: null
				}
			]
		},
		coachHomeworkSummary: { managedStudentCount: 0, assignedCount: 0, libraryCount: 0 },
		workspaceSnapshot: {
			savedStudiesCount: 6,
			ratingHighlight: {
				platform: 'Lichess',
				label: 'Rapid',
				rating: 1465
			}
		}
	}
};
