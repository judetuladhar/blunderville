import {
	clampBoardSize,
	DEFAULT_BOARD_SIZE,
	isValidHexColor,
	type BgMoodId,
	type BgTextureId,
	type BoardTextureId,
	type BoardThemeId,
	type MoveAnimationMode,
	type NotationStyle,
	type PieceSetId,
	type ThemePrefs
} from '$lib/types/db';

const STORAGE_KEY = 'bv_user_prefs';

export interface UserBoardPreferences {
	moveAnimation: MoveAnimationMode;
	notationStyle: NotationStyle;
	boardTheme: BoardThemeId;
	boardLightColor: string;
	boardDarkColor: string;
	boardTexture: BoardTextureId;
	pieceSet: PieceSetId;
	bgMood: BgMoodId;
	bgColor: string;
	bgTexture: BgTextureId;
	boardSize: number;
	soundEnabled: boolean;
}

const DEFAULTS: UserBoardPreferences = {
	moveAnimation: 'glide',
	notationStyle: 'letter',
	boardTheme: 'paper',
	boardLightColor: '',
	boardDarkColor: '',
	boardTexture: 'clean',
	pieceSet: 'cburnett',
	bgMood: 'warm',
	bgColor: '',
	bgTexture: 'paper',
	boardSize: DEFAULT_BOARD_SIZE,
	soundEnabled: true
};

function sanitizeHex(raw: unknown): string {
	return isValidHexColor(raw) ? raw.trim().toLowerCase() : '';
}

function sanitizePrefs(raw: Partial<ThemePrefs> | null | undefined): UserBoardPreferences {
	return {
		moveAnimation: raw?.moveAnimation === 'instant' ? 'instant' : 'glide',
		notationStyle: raw?.notationStyle === 'figurine' ? 'figurine' : 'letter',
		boardTheme:
			raw?.boardTheme === 'brown' || raw?.boardTheme === 'green' || raw?.boardTheme === 'slate'
				? raw.boardTheme
				: 'paper',
		boardLightColor: sanitizeHex(raw?.boardLightColor),
		boardDarkColor: sanitizeHex(raw?.boardDarkColor),
		boardTexture:
			raw?.boardTexture === 'wood' || raw?.boardTexture === 'marble' ? raw.boardTexture : 'clean',
		pieceSet:
			raw?.pieceSet === 'merida' || raw?.pieceSet === 'alpha' ? raw.pieceSet : 'cburnett',
		bgMood: raw?.bgMood === 'slate' || raw?.bgMood === 'studio' ? raw.bgMood : 'warm',
		bgColor: sanitizeHex(raw?.bgColor),
		bgTexture:
			raw?.bgTexture === 'clean' || raw?.bgTexture === 'wood' || raw?.bgTexture === 'marble'
				? raw.bgTexture
				: 'paper',
		boardSize: clampBoardSize(raw?.boardSize),
		soundEnabled: raw?.soundEnabled === false ? false : true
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
	const root = document.documentElement;
	root.dataset.boardTheme = prefs.boardTheme;
	root.dataset.boardTexture = prefs.boardTexture;
	root.dataset.bgMood = prefs.bgMood;
	root.dataset.bgTexture = prefs.bgTexture;
	root.style.setProperty('--bv-board-size', `${prefs.boardSize}px`);

	if (prefs.boardLightColor) root.style.setProperty('--board-light', prefs.boardLightColor);
	else root.style.removeProperty('--board-light');

	if (prefs.boardDarkColor) root.style.setProperty('--board-dark', prefs.boardDarkColor);
	else root.style.removeProperty('--board-dark');

	if (prefs.bgColor) root.style.setProperty('--bg-canvas', prefs.bgColor);
	else root.style.removeProperty('--bg-canvas');
}

class PreferencesStore {
	moveAnimation = $state<MoveAnimationMode>(DEFAULTS.moveAnimation);
	notationStyle = $state<NotationStyle>(DEFAULTS.notationStyle);
	boardTheme = $state<BoardThemeId>(DEFAULTS.boardTheme);
	boardLightColor = $state<string>(DEFAULTS.boardLightColor);
	boardDarkColor = $state<string>(DEFAULTS.boardDarkColor);
	boardTexture = $state<BoardTextureId>(DEFAULTS.boardTexture);
	pieceSet = $state<PieceSetId>(DEFAULTS.pieceSet);
	bgMood = $state<BgMoodId>(DEFAULTS.bgMood);
	bgColor = $state<string>(DEFAULTS.bgColor);
	bgTexture = $state<BgTextureId>(DEFAULTS.bgTexture);
	boardSize = $state<number>(DEFAULTS.boardSize);
	soundEnabled = $state<boolean>(DEFAULTS.soundEnabled);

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
			boardLightColor: patch.boardLightColor ?? this.boardLightColor,
			boardDarkColor: patch.boardDarkColor ?? this.boardDarkColor,
			boardTexture: patch.boardTexture ?? this.boardTexture,
			pieceSet: patch.pieceSet ?? this.pieceSet,
			bgMood: patch.bgMood ?? this.bgMood,
			bgColor: patch.bgColor ?? this.bgColor,
			bgTexture: patch.bgTexture ?? this.bgTexture,
			boardSize: patch.boardSize ?? this.boardSize,
			soundEnabled: patch.soundEnabled ?? this.soundEnabled
		});
		this.#apply(next, true);
	}

	setSoundEnabled(enabled: boolean): void {
		this.update({ soundEnabled: enabled });
	}

	#apply(next: UserBoardPreferences, persist: boolean): void {
		this.moveAnimation = next.moveAnimation;
		this.notationStyle = next.notationStyle;
		this.boardTheme = next.boardTheme;
		this.boardLightColor = next.boardLightColor;
		this.boardDarkColor = next.boardDarkColor;
		this.boardTexture = next.boardTexture;
		this.pieceSet = next.pieceSet;
		this.bgMood = next.bgMood;
		this.bgColor = next.bgColor;
		this.bgTexture = next.bgTexture;
		this.boardSize = next.boardSize;
		this.soundEnabled = next.soundEnabled;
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
