export interface TourStep {
	id: string;
	selector: string;
	title: string;
	body: string;
	placement?: 'top' | 'bottom' | 'left' | 'right' | 'auto';
}

const DASHBOARD_STEPS: TourStep[] = [
	{
		id: 'dash-greeting',
		selector: '[data-tour="dash-greeting"]',
		title: 'Greeting & Quick Actions',
		body: 'See your live classroom, homework, and connection summary along with 1-click actions to host, prepare, or join a classroom.',
		placement: 'bottom'
	},
	{
		id: 'dash-streaks',
		selector: '[data-tour="dash-streaks"]',
		title: 'Activity & Puzzle Streaks',
		body: 'Track your daily activity streak, streak freezes, puzzle streak, and today’s status across homework, live lessons, and the daily puzzle.',
		placement: 'bottom'
	},
	{
		id: 'dash-ratings',
		selector: '[data-tour="dash-ratings"]',
		title: 'Ratings & Workspace Snapshot',
		body: 'Check your highlighted Chess.com, Lichess, or ChessTempo rating alongside your connections, active homework, and saved PGN count.',
		placement: 'bottom'
	},
	{
		id: 'dash-classrooms',
		selector: '[data-tour="dash-classrooms"]',
		title: 'Prepared, Live & Recent Classrooms',
		body: 'Host or re-host prepared rooms, copy 6-character join codes, enter live rooms, or remove finished classrooms from your list.',
		placement: 'auto'
	},
	{
		id: 'dash-homework',
		selector: '[data-tour="dash-homework"]',
		title: 'Homework & Assignments',
		body: 'Track assigned studies, external links, and coach resources, or assign homework to your managed students.',
		placement: 'auto'
	},
	{
		id: 'dash-analysis',
		selector: '[data-tour="dash-analysis"]',
		title: 'Analysis Board & Collections',
		body: 'Open an interactive board with cloud Stockfish evaluation, the Masters database, and your personal PGN study collections.',
		placement: 'auto'
	},
	{
		id: 'dash-friends',
		selector: '[data-tour="dash-friends"]',
		title: 'Friends & Connections',
		body: 'View online friends, manage coach-student links, share your Connect Code or QR, and send direct classroom invites.',
		placement: 'auto'
	},
	{
		id: 'dash-daily-puzzle',
		selector: '[data-tour="dash-daily-puzzle"]',
		title: 'Daily Tactical Puzzle',
		body: 'Solve today’s Lichess daily puzzle right on your dashboard to extend your puzzle streak, or open it in Analysis.',
		placement: 'left'
	},
	{
		id: 'header-prefs',
		selector: '[data-tour="header-prefs"]',
		title: 'Theme & Board Preferences',
		body: 'Switch between Crinkled Cream Paper and Moonlit Paper dark mode, or replay this guided tour anytime.',
		placement: 'bottom'
	}
];

const ANALYSIS_STEPS: TourStep[] = [
	{
		id: 'board-canvas',
		selector: '[data-tour="board-canvas"]',
		title: 'Interactive Chessboard',
		body: 'Drag or click pieces to explore lines. Right-click squares or drag with the right mouse button to draw arrows and highlights; left-click to clear them.',
		placement: 'auto'
	},
	{
		id: 'board-resize',
		selector: '[data-tour="board-resize"]',
		title: 'Resize Your Board',
		body: 'Drag this corner grip to scale the board between 360px and 680px. Double-click the grip to reset to 520px.',
		placement: 'top'
	},
	{
		id: 'board-controls',
		selector: '[data-tour="board-controls"]',
		title: 'Navigation & Free-Edit',
		body: 'Step through moves, flip the board (F), or toggle Free-Edit to set up custom positions and castling/en passant rights.',
		placement: 'top'
	},
	{
		id: 'analysis-tools',
		selector: '[data-tour="analysis-tools"]',
		title: 'Moves, Engine & Masters DB',
		body: 'Inspect variations, add NAG symbols and comments, check cloud Stockfish evaluations, or browse Masters opening games.',
		placement: 'left'
	}
];

const ROOM_STEPS: TourStep[] = [
	{
		id: 'room-header',
		selector: '[data-tour="room-header"]',
		title: 'Live Classroom Controls',
		body: 'Copy or share the 6-character room code. Coaches can Sync everyone to their move, Sync & Freeze, lock room entry, or end the lesson.',
		placement: 'bottom'
	},
	{
		id: 'room-left',
		selector: '[data-tour="room-left"]',
		title: 'Chapters, Participants & Chat',
		body: 'Switch lesson chapters, see connected participants (with per-student lock/mute controls for coaches), and chat with the room.',
		placement: 'right'
	},
	{
		id: 'board-canvas',
		selector: '[data-tour="board-canvas"]',
		title: 'Shared Classroom Board',
		body: 'Watch the coach demonstrate lines in real time, or make moves and draw arrows when student access is enabled.',
		placement: 'auto'
	},
	{
		id: 'board-resize',
		selector: '[data-tour="board-resize"]',
		title: 'Personal Board Size',
		body: 'Drag this corner grip to resize your own board view between 360px and 680px without affecting anyone else.',
		placement: 'top'
	},
	{
		id: 'room-right',
		selector: '[data-tour="room-right"]',
		title: 'Notation, Tools & Notepad',
		body: 'Follow the move list, use enabled Engine/Masters tabs, or jot down private lesson notes in the Lesson Notepad.',
		placement: 'left'
	}
];

const PREP_STEPS: TourStep[] = [
	{
		id: 'prep-chapters',
		selector: '[data-tour="prep-chapters"]',
		title: 'Lesson Chapters',
		body: 'Set your classroom title and description, then add, reorder, duplicate, or import PGN/FEN chapters for your lesson.',
		placement: 'right'
	},
	{
		id: 'board-canvas',
		selector: '[data-tour="board-canvas"]',
		title: 'Prepare Moves & Arrows',
		body: 'Build your mainline and variations, draw teaching arrows, or toggle Free-Edit to craft custom drills and puzzles.',
		placement: 'auto'
	},
	{
		id: 'board-resize',
		selector: '[data-tour="board-resize"]',
		title: 'Resize Your Board',
		body: 'Drag this corner grip to scale the board between 360px and 680px, or double-click to reset to 520px.',
		placement: 'top'
	},
	{
		id: 'prep-tools',
		selector: '[data-tour="prep-tools"]',
		title: 'Annotations & Coach Notes',
		body: 'Attach move glyphs, collapsible labeled comments, and private coach notes that remain hidden from students during live class.',
		placement: 'left'
	}
];

const FRIENDS_STEPS: TourStep[] = [
	{
		id: 'friends-connect',
		selector: '[data-tour="friends-connect"]',
		title: 'Connect Code & QR Share',
		body: 'Open your personal BV Connect Code and scannable QR card, or enter a friend or coach code to send a request.',
		placement: 'bottom'
	},
	{
		id: 'friends-filters',
		selector: '[data-tour="friends-filters"]',
		title: 'Search & Filter Directory',
		body: 'Filter your connections by name, online status, relationship type, or Elo range.',
		placement: 'bottom'
	},
	{
		id: 'friends-list',
		selector: '[data-tour="friends-list"]',
		title: 'Friends & Coach-Student Links',
		body: 'Check live online status, view player profiles, or send a 1-click invite into your active live classroom.',
		placement: 'top'
	}
];

const HOMEWORK_STEPS: TourStep[] = [
	{
		id: 'homework-main',
		selector: '[data-tour="homework-main"]',
		title: 'Homework Workspace',
		body: 'Coaches can manage a reusable resource library and assign tasks to students; students can review assignments and mark items complete.',
		placement: 'auto'
	}
];

const DEMO_STEPS: TourStep[] = [
	{
		id: 'demo-role-switch',
		selector: '[data-tour="demo-role-switch"]',
		title: 'Switch Between Coach & Student',
		body: 'Start as Coach, then click Student to see Morphy\'s Opera Game finish disappear past move 10 (Played-Only anti-spoiler mode) and private Coach Notes hide automatically.',
		placement: 'bottom'
	},
	{
		id: 'board-controls',
		selector: '[data-tour="board-controls"]',
		title: 'Student Access & Free-Edit',
		body: 'Open Student Access to lock or unlock Movement, Engine, Database, and Notation visibility. Toggle Free-Edit on Chapter 2 to stack extra h-pawns or light-squared bishops and watch Stockfish still hold 0.00.',
		placement: 'top'
	},
	{
		id: 'board-canvas',
		selector: '[data-tour="board-canvas"]',
		title: 'Teaching Arrows & Highlights',
		body: 'Right-click squares or drag with the right mouse button to draw green/red/blue teaching arrows. Left-click anywhere on the board to clear your arrows.',
		placement: 'auto'
	},
	{
		id: 'board-resize',
		selector: '[data-tour="board-resize"]',
		title: 'Resize Your Board',
		body: 'Drag this corner grip to scale the board between 360px and 680px, or double-click to reset.',
		placement: 'top'
	},
	{
		id: 'room-right',
		selector: '[data-tour="room-right"]',
		title: 'Moves, Engine & Masters DB',
		body: 'Inspect Morphy\'s sacrificial lines, test Cloud Engine or local Stockfish evaluation, browse Masters games, or take notes in the Lesson Notepad.',
		placement: 'left'
	}
];

const DEMO_DASHBOARD_STEPS: TourStep[] = [
	{
		id: 'demo-dash-toggle',
		selector: '[data-tour="demo-dash-toggle"]',
		title: 'Switch Persona Preview',
		body: 'Toggle between Coach Emily and Student Adi to see how streaks, freeze protection, rosters, invites, and homework differ by role.',
		placement: 'bottom'
	},
	...DASHBOARD_STEPS
];

export function getTourStepsForPath(pathname: string): TourStep[] {
	if (pathname === '/dashboard') return DASHBOARD_STEPS;
	if (pathname === '/demo/dashboard') return DEMO_DASHBOARD_STEPS;
	if (pathname === '/analysis') return ANALYSIS_STEPS;
	if (pathname === '/friends') return FRIENDS_STEPS;
	if (pathname === '/homework') return HOMEWORK_STEPS;
	if (pathname === '/demo') return DEMO_STEPS;
	if (pathname.startsWith('/rooms/')) return ROOM_STEPS;
	if (pathname.startsWith('/prep/')) return PREP_STEPS;
	return [];
}

export function filterVisibleTourSteps(
	steps: TourStep[],
	isSelectorVisible: (selector: string) => boolean
): TourStep[] {
	return steps.filter((step) => isSelectorVisible(step.selector));
}
