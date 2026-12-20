<script lang="ts">
	import { preferences } from '$lib/stores/preferences.svelte';
	import { clampBoardSize, DEFAULT_BOARD_SIZE } from '$lib/types/db';

	interface Props {
		size?: number;
		onResize?: (nextSize: number) => void;
		onReset?: () => void;
	}

	let { size, onResize, onReset }: Props = $props();

	let dragging = $state(false);
	let startX = 0;
	let startY = 0;
	let startSize = DEFAULT_BOARD_SIZE;

	const currentSize = $derived(size ?? preferences.boardSize);

	function handlePointerDown(event: PointerEvent): void {
		event.preventDefault();
		event.stopPropagation();
		dragging = true;
		startX = event.clientX;
		startY = event.clientY;
		startSize = currentSize;
		try {
			(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
		} catch {
			// Ignore capture errors in synthetic test environments
		}
	}

	function handlePointerMove(event: PointerEvent): void {
		if (!dragging) return;
		event.preventDefault();
		event.stopPropagation();
		const delta = Math.round((event.clientX - startX + (event.clientY - startY)) / 2);
		const nextSize = clampBoardSize(startSize + delta);
		if (onResize) {
			onResize(nextSize);
		} else {
			preferences.update({ boardSize: nextSize });
		}
	}

	function handlePointerUp(event: PointerEvent): void {
		if (!dragging) return;
		dragging = false;
		event.stopPropagation();
		try {
			if ((event.currentTarget as HTMLElement).hasPointerCapture(event.pointerId)) {
				(event.currentTarget as HTMLElement).releasePointerCapture(event.pointerId);
			}
		} catch {
			// Ignore capture release errors
		}
	}

	function handleDoubleClick(event: MouseEvent): void {
		event.preventDefault();
		event.stopPropagation();
		if (onReset) {
			onReset();
		} else {
			preferences.update({ boardSize: DEFAULT_BOARD_SIZE });
		}
	}
</script>

<button
	type="button"
	data-tour="board-resize"
	aria-label="Drag to resize chessboard (double-click to reset)"
	title="Drag to resize board (double-click to reset)"
	onpointerdown={handlePointerDown}
	onpointermove={handlePointerMove}
	onpointerup={handlePointerUp}
	onpointercancel={handlePointerUp}
	ondblclick={handleDoubleClick}
	class="hidden md:flex absolute -bottom-2 -right-2 z-20 h-6 w-6 cursor-nwse-resize items-center justify-center rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-muted)] shadow-sm transition-colors hover:border-[var(--accent-brand)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-brand)] {dragging
		? 'border-[var(--accent-brand)] text-[var(--text-primary)]'
		: ''}"
>
	<svg viewBox="0 0 12 12" class="h-3 w-3 pointer-events-none" aria-hidden="true">
		<path
			d="M3 11L11 3M7 11L11 7"
			stroke="currentColor"
			stroke-width="1.5"
			stroke-linecap="round"
		/>
	</svg>
</button>
