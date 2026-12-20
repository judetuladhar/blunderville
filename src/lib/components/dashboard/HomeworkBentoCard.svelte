<script lang="ts">
	import { BookMarked, ExternalLink } from '@lucide/svelte';
	import type { CoachHomeworkSummary } from '$lib/server/dashboard/queries';
	import type { HomeworkAssignmentRow, HomeworkSourceType } from '$lib/types/db';
	import { sanitizeHomeworkHref } from '$lib/utils/links';

	let {
		mode,
		assignments,
		totalActiveCount,
		coachSummary
	}: {
		mode: 'coach' | 'student';
		assignments: HomeworkAssignmentRow[];
		totalActiveCount: number;
		coachSummary: CoachHomeworkSummary;
	} = $props();

	const SOURCE_LABELS: Record<HomeworkSourceType, string> = {
		youtube: 'YouTube',
		lichess_study: 'Lichess',
		google_doc: 'Doc',
		blunderville_game: 'Game',
		external: 'Link'
	};
</script>

{#if mode === 'student'}
	<section
		data-tour="dash-homework"
		class="flex flex-col justify-between rounded-lg border p-5 shadow-sm"
		style="background-color: var(--bg-card); border-color: var(--border-subtle);"
		aria-label="Pinned homework"
	>
		<div class="flex items-center justify-between gap-2">
			<div class="flex items-center gap-2">
				<BookMarked class="h-5 w-5" style="color: var(--accent-action);" aria-hidden="true" />
				<h2 class="text-base font-semibold" style="color: var(--text-primary);">Homework</h2>
			</div>
			{#if totalActiveCount > 0}
				<a
					href="/homework"
					class="bv-btn rounded-md border px-2 py-0.5 text-xs font-medium"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--accent-action);"
				>
					{totalActiveCount > 4 ? `View All (${totalActiveCount})` : 'View All'}
				</a>
			{:else}
				<a href="/homework" class="text-xs underline" style="color: var(--text-muted);">
					Manage
				</a>
			{/if}
		</div>

		{#if assignments.length > 0}
			<div class="mt-3 grid grid-cols-2 gap-2">
				{#each assignments.slice(0, 4) as item (item.id)}
					{@const safeLink = sanitizeHomeworkHref(item.url)}
					{#if safeLink}
						<a
							href={safeLink.href}
							target={safeLink.external ? '_blank' : undefined}
							rel={safeLink.external ? 'noopener noreferrer' : undefined}
							class="bv-btn flex flex-col justify-between rounded-md border p-2.5 text-left"
							style="background-color: var(--bg-canvas); border-color: var(--border-subtle);"
						>
							<div class="flex items-center justify-between gap-1">
								<span class="inline-flex items-center gap-1 text-[10px] font-semibold" style="color: var(--accent-brand);">
									{#if item.completed_at}
										<span class="h-1.5 w-1.5 rounded-full" style="background-color: var(--accent-action);"></span>
									{/if}
									<span>{SOURCE_LABELS[item.source_type]}</span>
								</span>
								{#if safeLink.external}
									<ExternalLink class="h-3 w-3 shrink-0" style="color: var(--text-muted);" aria-hidden="true" />
								{/if}
							</div>
							<p class="mt-2 line-clamp-2 text-xs font-medium" style="color: var(--text-primary);">
								{item.title}
							</p>
						</a>
					{:else}
						<div
							class="flex flex-col justify-between rounded-md border p-2.5 opacity-60"
							style="background-color: var(--bg-elevated); border-color: var(--border-subtle);"
						>
							<span class="text-[10px] font-semibold" style="color: var(--text-muted);">
								{SOURCE_LABELS[item.source_type]}
							</span>
							<p class="mt-2 line-clamp-2 text-xs" style="color: var(--text-muted);">{item.title}</p>
						</div>
					{/if}
				{/each}
			</div>
		{:else}
			<p class="mt-4 text-xs" style="color: var(--text-muted);">
				No active homework assigned yet.
			</p>
		{/if}
	</section>
{:else}
	<a
		data-tour="dash-homework"
		href="/homework"
		class="bv-bento-card flex flex-col justify-between rounded-lg border p-5 shadow-sm"
	>
		<div>
			<div class="flex items-center gap-2.5">
				<BookMarked class="h-5 w-5" style="color: var(--accent-action);" aria-hidden="true" />
				<h2 class="text-base font-semibold" style="color: var(--text-primary);">
					Assigned Homework
				</h2>
			</div>

			<p class="mt-3 text-sm" style="color: var(--text-muted);">
				Manage pinned study links and practice assignments for your students.
			</p>
		</div>

		<div
			class="mt-4 flex items-center gap-4 border-t pt-3 text-xs"
			style="border-color: var(--border-subtle); color: var(--text-muted);"
		>
			<span><strong style="color: var(--text-primary);">{coachSummary.managedStudentCount}</strong> students</span>
			<span><strong style="color: var(--text-primary);">{coachSummary.assignedCount}</strong> active</span>
			{#if typeof coachSummary.libraryCount === 'number'}
				<span><strong style="color: var(--text-primary);">{coachSummary.libraryCount}</strong> library</span>
			{/if}
		</div>
	</a>
{/if}
