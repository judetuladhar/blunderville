export type ThemeMode = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'blunderville-theme';

/**
 * Svelte 5 Runes theme controller for Crinkled Cream Paper (light)
 * and Moonlit Paper (dark) palettes.
 */
export class ThemeStore {
	#mode = $state<ThemeMode>('light');

	get current(): ThemeMode {
		return this.#mode;
	}

	get isDark(): boolean {
		return this.#mode === 'dark';
	}

	init(): void {
		if (typeof window === 'undefined') {
			return;
		}

		let resolved: ThemeMode = 'light';
		try {
			const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
			if (stored === 'dark' || stored === 'light') {
				resolved = stored;
			} else if (
				typeof window.matchMedia === 'function' &&
				window.matchMedia('(prefers-color-scheme: dark)').matches
			) {
				resolved = 'dark';
			}
		} catch {
			// Fallback to DOM state if storage is unavailable
			resolved = document.documentElement.classList.contains('dark') ? 'dark' : 'light';
		}

		this.#mode = resolved;
		this.#applyToDom(resolved);
	}

	setTheme(mode: ThemeMode): void {
		this.#mode = mode;
		this.#applyToDom(mode);

		if (typeof window !== 'undefined') {
			try {
				window.localStorage.setItem(THEME_STORAGE_KEY, mode);
			} catch {
				// Ignore storage write errors in restricted environments
			}
		}
	}

	toggle(): void {
		this.setTheme(this.#mode === 'dark' ? 'light' : 'dark');
	}

	#applyToDom(mode: ThemeMode): void {
		if (typeof document !== 'undefined') {
			document.documentElement.classList.toggle('dark', mode === 'dark');
		}
	}
}

export const themeStore = new ThemeStore();
