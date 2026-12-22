<script lang="ts">
	import { Flame, Puzzle, Snowflake, TrendingUp } from '@lucide/svelte';
	import type { DashboardWorkspaceSnapshot } from '$lib/server/dashboard/queries';
	import type { UserStreakState } from '$lib/types/streaks';

	let {
		streak,
		freezeNote = '',
		activeRole,
		homeworkCount,
		liveRoomsCount,
		connectionCount,
		workspaceSnapshot
	}: {
		streak: UserStreakState;
		freezeNote?: string;
		activeRole: 'coach' | 'student';
		homeworkCount: number;
		liveRoomsCount: number;
		connectionCount: number;
		workspaceSnapshot: DashboardWorkspaceSnapshot;
	} = $props();
</script>

<section class="grid grid-cols-1 gap-4 lg:grid-cols-3" aria-label="Activity and workspace stats">
	<article
		class="flex flex-col justify-between space-y-3 rounded-lg border p-4 shadow-sm"
		style="background-color: var(--bg-card); border-color: var(--border-subtle);"
	>
		<div class="flex items-start justify-between gap-2">
			<div class="flex items-center gap-2">
				<Flame class="h-4 w-4" style="color: var(--accent-brand);" aria-hidden="true" />
				<h3 class="text-sm font-semibold" style="color: var(--text-primary);">Activity streak</h3>
			</div>
			<span
				class="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium"
				style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-muted);"
				title="Streak freezes protect your daily streak when you miss a day"
			>
				<Snowflake class="h-3 w-3" style="color: var(--accent-brand);" aria-hidden="true" />
				<span>{streak.streakFreezes}/3 freezes</span>
			</span>
		</div>

		<div class="flex items-baseline justify-between gap-2">
			<div>
				<span class="font-mono text-2xl font-bold" style="color: var(--text-primary);">
					{streak.currentStreak}
				</span>
				<span class="ml-1 text-xs" style="color: var(--text-muted);">
					{streak.currentStreak === 1 ? 'day' : 'days'}
				</span>
			</div>
			<span class="text-xs" style="color: var(--text-muted);">Best: {streak.longestStreak}</span>
		</div>

		{#if freezeNote}
			<p class="text-[11px] font-medium" style="color: var(--accent-brand);">{freezeNote}</p>
		{/if}

		<div class="grid grid-cols-3 gap-1.5 border-t pt-2.5 text-[11px]" style="border-color: var(--border-subtle);">
			<div class="rounded-md border px-2 py-1" style="background-color: var(--bg-elevated); border-color: var(--border-subtle);">
				<span class="block" style="color: var(--text-muted);">Homework</span>
				<span class="font-semibold" style="color: var(--text-primary);">
					{homeworkCount > 0 ? `${homeworkCount} active` : 'All done'}
				</span>
			</div>
			<div class="rounded-md border px-2 py-1" style="background-color: var(--bg-elevated); border-color: var(--border-subtle);">
				<span class="block" style="color: var(--text-muted);">Lessons</span>
				<span class="font-semibold" style="color: var(--text-primary);">
					{liveRoomsCount > 0 ? `${liveRoomsCount} live` : 'Ready'}
				</span>
			</div>
			<div class="rounded-md border px-2 py-1" style="background-color: var(--bg-elevated); border-color: var(--border-subtle);">
				<span class="block" style="color: var(--text-muted);">Puzzle</span>
				<span class="font-semibold" style={streak.solvedToday ? 'color: var(--accent-action);' : 'color: var(--text-primary);'}>
					{streak.solvedToday ? 'Solved' : 'Unsolved'}
				</span>
			</div>
		</div>
	</article>

	<article
		class="flex flex-col justify-between space-y-3 rounded-lg border p-4 shadow-sm"
		style="background-color: var(--bg-card); border-color: var(--border-subtle);"
	>
		<div class="flex items-center justify-between gap-2">
			<div class="flex items-center gap-2">
				<Puzzle class="h-4 w-4" style="color: var(--accent-action);" aria-hidden="true" />
				<h3 class="text-sm font-semibold" style="color: var(--text-primary);">Puzzle streak</h3>
			</div>
			<span class="inline-flex items-center gap-1.5 text-xs font-medium" style="color: var(--text-muted);">
				<span
					class="h-2 w-2 rounded-full"
					style={`background-color: ${streak.solvedToday ? 'var(--accent-action)' : '#d97706'};`}
				></span>
				<span>{streak.solvedToday ? 'Solved today' : 'Unsolved today'}</span>
			</span>
		</div>

		<div class="flex items-baseline justify-between gap-2">
			<div>
				<span class="font-mono text-2xl font-bold" style="color: var(--text-primary);">
					{streak.puzzleStreak}
				</span>
				<span class="ml-1 text-xs" style="color: var(--text-muted);">
					{streak.puzzleStreak === 1 ? 'day' : 'days'}
				</span>
			</div>
			<span class="text-xs" style="color: var(--text-muted);">Best: {streak.longestPuzzleStreak}</span>
		</div>

		<p class="border-t pt-2.5 text-xs" style="border-color: var(--border-subtle); color: var(--text-muted);">
			{streak.solvedToday
				? 'Daily puzzle completed. Come back tomorrow to extend your streak.'
				: 'Solve today’s daily puzzle below to lock in your puzzle streak.'}
		</p>
	</article>

	<article
		class="flex flex-col justify-between space-y-3 rounded-lg border p-4 shadow-sm"
		style="background-color: var(--bg-card); border-color: var(--border-subtle);"
	>
		<div class="flex items-center justify-between gap-2">
			<div class="flex items-center gap-2">
				<TrendingUp class="h-4 w-4" style="color: var(--accent-brand);" aria-hidden="true" />
				<h3 class="text-sm font-semibold" style="color: var(--text-primary);">Ratings &amp; workspace</h3>
			</div>
			{#if workspaceSnapshot.ratingHighlight}
				<span class="text-[11px] font-medium" style="color: var(--text-muted);">
					{workspaceSnapshot.ratingHighlight.platform}
				</span>
			{/if}
		</div>

		{#if workspaceSnapshot.ratingHighlight}
			<div class="flex items-baseline justify-between gap-2">
				<div>
					<span class="font-mono text-2xl font-bold" style="color: var(--text-primary);">
						{workspaceSnapshot.ratingHighlight.rating}
					</span>
					<span class="ml-1.5 text-xs font-medium" style="color: var(--text-muted);">
						{workspaceSnapshot.ratingHighlight.label}
					</span>
				</div>
				{#if workspaceSnapshot.ratingHighlight.secondaryRating}
					<span class="font-mono text-xs" style="color: var(--text-muted);">
						{workspaceSnapshot.ratingHighlight.secondaryLabel}: {workspaceSnapshot.ratingHighlight.secondaryRating}
					</span>
				{/if}
			</div>
		{:else}
			<a href="/profile" class="text-xs font-semibold hover:underline" style="color: var(--accent-brand);">
				Link Lichess or Chess.com on Profile
			</a>
		{/if}

		<div class="grid grid-cols-3 gap-1.5 border-t pt-2.5 text-[11px]" style="border-color: var(--border-subtle);">
			<div class="rounded-md border px-2 py-1" style="background-color: var(--bg-elevated); border-color: var(--border-subtle);">
				<span class="block" style="color: var(--text-muted);">{activeRole === 'coach' ? 'Students' : 'Friends'}</span>
				<span class="font-mono font-bold" style="color: var(--text-primary);">{connectionCount}</span>
			</div>
			<div class="rounded-md border px-2 py-1" style="background-color: var(--bg-elevated); border-color: var(--border-subtle);">
				<span class="block" style="color: var(--text-muted);">Active HW</span>
				<span class="font-mono font-bold" style="color: var(--text-primary);">{homeworkCount}</span>
			</div>
			<div class="rounded-md border px-2 py-1" style="background-color: var(--bg-elevated); border-color: var(--border-subtle);">
				<span class="block" style="color: var(--text-muted);">Saved PGNs</span>
				<span class="font-mono font-bold" style="color: var(--text-primary);">{workspaceSnapshot.savedStudiesCount}</span>
			</div>
		</div>
	</article>
</section>
