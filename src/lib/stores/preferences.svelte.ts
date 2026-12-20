import type {
	BgMoodId,
	BoardThemeId,
	MoveAnimationMode,
	NotationStyle,
	PieceSetId,
	ThemePrefs
} from '$lib/types/db';

const STORAGE_KEY = 'bv_user_prefs';

export interface UserBoardPreferences {
	moveAnimation: MoveAnimationMode;
	notationStyle: NotationStyle;
	boardTheme: BoardThemeId;
	pieceSet: PieceSetId;
	bgMood: BgMoodId;
}

const DEFAULTS: UserBoardPreferences = {
	moveAnimation: 'glide',
	notationStyle: 'letter',
	boardTheme: 'paper',
	pieceSet: 'cburnett',
	bgMood: 'warm'
};

function sanitizePrefs(raw: Partial<ThemePrefs> | null | undefined): UserBoardPreferences {
	return {
		moveAnimation: raw?.moveAnimation === 'instant' ? 'instant' : 'glide',
		notationStyle: raw?.notationStyle === 'figurine' ? 'figurine' : 'letter',
		boardTheme:
			raw?.boardTheme === 'brown' || raw?.boardTheme === 'green' || raw?.boardTheme === 'slate'
				? raw.boardTheme
				: 'paper',
		pieceSet:
			raw?.pieceSet === 'merida' || raw?.pieceSet === 'alpha' ? raw.pieceSet : 'cburnett',
		bgMood: raw?.bgMood === 'slate' || raw?.bgMood === 'studio' ? raw.bgMood : 'warm'
	};
}

function readLocalPrefs(): UserBoardPreferences {
	if (typeof window === 'undefined') return { ...DEFAULTS };
	try {
		const raw = window.localStorage.getItem(STORAGE_KEY);
		if (!raw) return { ...DEFAULTS };
		return sanitizePrefs(JSON.parse(raw) as Partial<ThemePrefs>);
	} catch {
		return { ...DEFAULTS };
	}
}

function applyDomAttributes(prefs: UserBoardPreferences): void {
	if (typeof document === 'undefined') return;
	document.documentElement.dataset.boardTheme = prefs.boardTheme;
	document.documentElement.dataset.bgMood = prefs.bgMood;
}

class PreferencesStore {
	moveAnimation = $state<MoveAnimationMode>(DEFAULTS.moveAnimation);
	notationStyle = $state<NotationStyle>(DEFAULTS.notationStyle);
	boardTheme = $state<BoardThemeId>(DEFAULTS.boardTheme);
	pieceSet = $state<PieceSetId>(DEFAULTS.pieceSet);
	bgMood = $state<BgMoodId>(DEFAULTS.bgMood);

	#authenticated = false;
	#saveTimer: ReturnType<typeof setTimeout> | null = null;
	#initialized = false;

	init(serverPrefs?: ThemePrefs | null, isAuthenticated = false): void {
		this.#authenticated = isAuthenticated;
		if (this.#initialized && !serverPrefs) return;

		const local = readLocalPrefs();
		const merged = serverPrefs ? sanitizePrefs({ ...local, ...serverPrefs }) : local;
		this.#apply(merged, false);
		this.#initialized = true;
	}

	update(patch: Partial<UserBoardPreferences>): void {
		const next = sanitizePrefs({
			moveAnimation: patch.moveAnimation ?? this.moveAnimation,
			notationStyle: patch.notationStyle ?? this.notationStyle,
			boardTheme: patch.boardTheme ?? this.boardTheme,
			pieceSet: patch.pieceSet ?? this.pieceSet,
			bgMood: patch.bgMood ?? this.bgMood
		});
		this.#apply(next, true);
	}

	#apply(next: UserBoardPreferences, persist: boolean): void {
		this.moveAnimation = next.moveAnimation;
		this.notationStyle = next.notationStyle;
		this.boardTheme = next.boardTheme;
		this.pieceSet = next.pieceSet;
		this.bgMood = next.bgMood;
		applyDomAttributes(next);

		if (typeof window !== 'undefined') {
			try {
				window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
			} catch {
				// Ignore storage quota errors
			}
		}

		if (persist && this.#authenticated && typeof fetch === 'function') {
			if (this.#saveTimer) clearTimeout(this.#saveTimer);
			this.#saveTimer = setTimeout(() => {
				void fetch('/api/profile/preferences', {
					method: 'PUT',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify(next)
				}).catch(() => undefined);
			}, 250);
		}
	}
}

export const preferences = new PreferencesStore();
