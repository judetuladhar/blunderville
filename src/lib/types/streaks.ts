export interface UserStreakState {
	currentStreak: number;
	longestStreak: number;
	lastActiveDate: string | null;
	streakFreezes: number;
	puzzleStreak: number;
	longestPuzzleStreak: number;
	lastPuzzleSolvedDate: string | null;
	solvedToday: boolean;
}

export interface DailyPuzzleData {
	puzzleDate: string;
	puzzleId: string;
	fen: string;
	orientation: 'w' | 'b';
	lastMove: { from: string; to: string } | null;
	solution: string[];
	rating: number;
	themes: string[];
}
