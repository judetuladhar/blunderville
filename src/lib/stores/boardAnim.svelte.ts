export type BoardAnimMode = 'glide' | 'instant';

const STORAGE_KEY = 'bv_board_anim';

function readInitialMode(): BoardAnimMode {
	if (typeof window === 'undefined') return 'glide';
	try {
		return window.localStorage.getItem(STORAGE_KEY) === 'instant' ? 'instant' : 'glide';
	} catch {
		return 'glide';
	}
}

class BoardAnimStore {
	mode = $state<BoardAnimMode>(readInitialMode());

	toggle(): void {
		this.mode = this.mode === 'glide' ? 'instant' : 'glide';
		if (typeof window !== 'undefined') {
			try {
				window.localStorage.setItem(STORAGE_KEY, this.mode);
			} catch {
				// Ignore storage errors
			}
		}
	}
}

export const boardAnim = new BoardAnimStore();
