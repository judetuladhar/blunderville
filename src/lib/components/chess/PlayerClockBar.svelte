<script lang="ts">
	import { Clock } from '@lucide/svelte';
	import { formatClockDisplay, formatTimeControl } from '$lib/chess/pgn';
	import type { Color, PgnHeaders } from '$lib/chess/types';

	let {
		headers,
		whiteClock,
		blackClock,
		side,
		orientation
	}: {
		headers?: PgnHeaders;
		whiteClock?: string;
		blackClock?: string;
		side: 'top' | 'bottom';
		orientation: Color;
	} = $props();

	let colorForSide = $derived<Color>(
		side === 'top' ? (orientation === 'w' ? 'b' : 'w') : orientation
	);
	let playerName = $derived(
		colorForSide === 'w' ? headers?.white : headers?.black
	);
	let playerElo = $derived(
		colorForSide === 'w' ? headers?.whiteElo : headers?.blackElo
	);
	let clock = $derived(colorForSide === 'w' ? whiteClock : blackClock);
	let formattedClock = $derived(clock ? formatClockDisplay(clock) : undefined);
	let eventLine = $derived.by(() => {
		if (side !== 'top') return '';
		const tc = headers?.timeControl ? formatTimeControl(headers.timeControl) : undefined;
		const parts = [headers?.event, tc, headers?.eco, headers?.termination].filter(Boolean);
		return parts.join(' · ');
	});
	let visible = $derived(Boolean(playerName || playerElo || formattedClock || eventLine));
</script>

{#if visible}
	<div
		class="flex w-full items-center justify-between gap-2 rounded-md border px-2.5 py-1 text-xs md:w-[min(var(--bv-board-size,540px),calc(100vw-48px))] xl:w-[min(var(--bv-board-size,540px),max(360px,calc(100vw-640px)))]"
		style="background-color: var(--bg-card); border-color: var(--border-subtle);"
	>
		<div class="flex min-w-0 items-center gap-2">
			<span
				class="h-2.5 w-2.5 shrink-0 rounded-sm border"
				style={`border-color: var(--border-subtle); background-color: ${colorForSide === 'w' ? '#FFFDF8' : '#1E1B18'};`}
			></span>
			<span class="truncate font-semibold" style="color: var(--text-primary);">
				{playerName ?? (colorForSide === 'w' ? 'White' : 'Black')}
			</span>
			{#if playerElo}
				<span class="font-mono text-[11px]" style="color: var(--text-muted);">({playerElo})</span>
			{/if}
			{#if eventLine}
				<span class="hidden truncate text-[11px] sm:inline" style="color: var(--text-muted);">
					{eventLine}
				</span>
			{/if}
		</div>

		{#if formattedClock}
			<span
				class="inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[11px] font-bold"
				style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
			>
				<Clock class="h-3 w-3" aria-hidden="true" />
				<span>{formattedClock}</span>
			</span>
		{/if}
	</div>
{/if}
