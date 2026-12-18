import { beforeEach, describe, expect, it } from 'vitest';
import { THEME_STORAGE_KEY, ThemeStore } from './theme.svelte';

function createMemoryStorage(): Storage {
	const store = new Map<string, string>();
	return {
		get length() {
			return store.size;
		},
		clear() {
			store.clear();
		},
		getItem(key: string) {
			return store.get(key) ?? null;
		},
		key(index: number) {
			return Array.from(store.keys())[index] ?? null;
		},
		removeItem(key: string) {
			store.delete(key);
		},
		setItem(key: string, value: string) {
			store.set(key, value);
		}
	};
}

describe('ThemeStore', () => {
	beforeEach(() => {
		const storage = createMemoryStorage();
		Object.defineProperty(window, 'localStorage', {
			value: storage,
			configurable: true
		});
		Object.defineProperty(globalThis, 'localStorage', {
			value: storage,
			configurable: true
		});
		document.documentElement.classList.remove('dark');
	});

	it('defaults to light mode when storage is empty and prefers-color-scheme is not dark', () => {
		const store = new ThemeStore();
		store.init();

		expect(store.current).toBe('light');
		expect(store.isDark).toBe(false);
		expect(document.documentElement.classList.contains('dark')).toBe(false);
	});

	it('restores saved dark preference from localStorage on init', () => {
		window.localStorage.setItem(THEME_STORAGE_KEY, 'dark');
		const store = new ThemeStore();
		store.init();

		expect(store.current).toBe('dark');
		expect(store.isDark).toBe(true);
		expect(document.documentElement.classList.contains('dark')).toBe(true);
	});

	it('toggles between light and dark and persists to localStorage', () => {
		const store = new ThemeStore();
		store.init();

		store.toggle();
		expect(store.current).toBe('dark');
		expect(document.documentElement.classList.contains('dark')).toBe(true);
		expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');

		store.toggle();
		expect(store.current).toBe('light');
		expect(document.documentElement.classList.contains('dark')).toBe(false);
		expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
	});

	it('sets an explicit theme mode', () => {
		const store = new ThemeStore();
		store.setTheme('dark');

		expect(store.isDark).toBe(true);
		expect(document.documentElement.classList.contains('dark')).toBe(true);
		expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
	});
});
