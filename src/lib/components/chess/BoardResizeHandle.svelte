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

{#if dragging}
	<div
		aria-live="polite"
		class="pointer-events-none absolute bottom-3 right-3 z-30 rounded-md border px-2 py-0.5 font-mono text-[11px] font-bold shadow-md"
		style="background-color: var(--bg-card); border-color: var(--accent-brand); color: var(--text-primary);"
	>
		{currentSize} × {currentSize}
	</div>
{/if}

<button
	type="button"
	data-tour="board-resize"
	aria-label="Drag corner to resize chessboard (double-click to reset)"
	title="Drag to resize board (double-click to reset)"
	onpointerdown={handlePointerDown}
	onpointermove={handlePointerMove}
	onpointerup={handlePointerUp}
	onpointercancel={handlePointerUp}
	ondblclick={handleDoubleClick}
	class="hidden md:flex group absolute -bottom-1.5 -right-1.5 z-20 h-4 w-4 cursor-nwse-resize items-center justify-center rounded-[3px] border-2 shadow-sm transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-brand)] {dragging
		? 'opacity-100 scale-110'
		: 'opacity-75 hover:opacity-100'}"
	style="background-color: var(--bg-card); border-color: var(--accent-brand);"
>
	<span class="h-1.5 w-1.5 rounded-[1px]" style="background-color: var(--accent-brand);"></span>
</button>
