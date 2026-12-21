<script lang="ts">
	import { Flame, Puzzle, Snowflake } from '@lucide/svelte';
	import type { UserStreakState } from '$lib/types/streaks';

	let { streak, freezeNote = '' }: { streak: UserStreakState; freezeNote?: string } = $props();
</script>

<section
	class="space-y-3 rounded-lg border p-5 shadow-sm"
	style="background-color: var(--bg-card); border-color: var(--border-subtle);"
	aria-label="Activity and puzzle streaks"
>
	<div class="flex items-center justify-between gap-2">
		<div class="flex items-center gap-2">
			<Flame class="h-4 w-4" style="color: var(--accent-action);" aria-hidden="true" />
			<h2 class="text-base font-semibold" style="color: var(--text-primary);">Streaks</h2>
		</div>

		<span class="inline-flex items-center gap-1.5 text-xs font-medium" style="color: var(--text-muted);">
			<Snowflake class="h-3.5 w-3.5" style="color: var(--accent-brand);" aria-hidden="true" />
			<span>{streak.streakFreezes}/3 Freezes</span>
		</span>
	</div>

	<div class="grid grid-cols-2 gap-2.5">
		<div
			class="rounded-md border px-3 py-2"
			style="background-color: var(--bg-elevated); border-color: var(--border-subtle);"
		>
			<p class="text-[11px] font-medium" style="color: var(--text-muted);">Activity Streak</p>
			<p class="mt-0.5 font-mono text-lg font-extrabold" style="color: var(--text-primary);">
				{streak.currentStreak}d
			</p>
			<p class="text-[10px]" style="color: var(--text-muted);">Best {streak.longestStreak}d</p>
		</div>

		<div
			class="rounded-md border px-3 py-2"
			style="background-color: var(--bg-elevated); border-color: var(--border-subtle);"
		>
			<div class="flex items-center justify-between gap-1">
				<p class="text-[11px] font-medium" style="color: var(--text-muted);">Daily Puzzle</p>
				<Puzzle class="h-3 w-3" style="color: var(--accent-brand);" aria-hidden="true" />
			</div>
			<p class="mt-0.5 font-mono text-lg font-extrabold" style="color: var(--text-primary);">
				{streak.puzzleStreak}d
			</p>
			<p class="inline-flex items-center gap-1 text-[10px]" style="color: var(--text-muted);">
				<span
					class="h-1.5 w-1.5 rounded-full"
					style={streak.solvedToday
						? 'background-color: var(--accent-action);'
						: 'background-color: #d97706;'}
				></span>
				<span>{streak.solvedToday ? 'Solved today' : 'Ready'}</span>
			</p>
		</div>
	</div>

	{#if freezeNote}
		<p class="inline-flex items-center gap-1.5 text-[11px] font-medium" style="color: var(--text-muted);">
			<span class="h-1.5 w-1.5 shrink-0 rounded-full" style="background-color: var(--accent-brand);"></span>
			<span>{freezeNote}</span>
		</p>
	{/if}
</section>
