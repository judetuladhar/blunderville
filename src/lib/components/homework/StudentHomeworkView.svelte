<script lang="ts">
	import { enhance } from '$app/forms';
	import { Check, ExternalLink, RotateCcw } from '@lucide/svelte';
	import type { StudentHomeworkItem } from '$lib/types/homework';
	import { sanitizeHomeworkHref } from '$lib/utils/links';

	let {
		assignments,
		studentError = null,
		studentMessage = null
	}: {
		assignments: StudentHomeworkItem[];
		studentError?: string | null;
		studentMessage?: string | null;
	} = $props();

	let tab = $state<'active' | 'completed' | 'archived'>('active');
	let coachFilter = $state('all');

	let coaches = $derived.by(() => {
		const map = new Map<string, string>();
		for (const a of assignments) {
			if (!map.has(a.coachId)) map.set(a.coachId, a.coachDisplayName);
		}
		return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
	});

	let filtered = $derived(
		assignments.filter((a) => {
			if (coachFilter !== 'all' && a.coachId !== coachFilter) return false;
			if (tab === 'active') return a.isActive && !a.completedAt;
			if (tab === 'completed') return a.isActive && Boolean(a.completedAt);
			return !a.isActive;
		})
	);
</script>

<section
	class="space-y-4 rounded-lg border p-5 shadow-sm"
	style="background-color: var(--bg-card); border-color: var(--border-subtle);"
>
	<div class="flex flex-wrap items-center justify-between gap-3">
		<div class="flex flex-wrap items-center gap-1 rounded-md border p-1 text-xs" style="background-color: var(--bg-elevated); border-color: var(--border-subtle);">
			{#each [['active', 'To Do'], ['completed', 'Completed'], ['archived', 'Archived']] as [k, label] (k)}
				<button
					type="button"
					onclick={() => (tab = k as 'active' | 'completed' | 'archived')}
					class="rounded-md px-3 py-1 font-semibold cursor-pointer"
					style={tab === k
						? 'background-color: var(--bg-card); color: var(--text-primary);'
						: 'color: var(--text-muted);'}
				>
					{label}
				</button>
			{/each}
		</div>

		{#if coaches.length > 1}
			<select
				bind:value={coachFilter}
				aria-label="Filter by coach"
				class="rounded-md border px-3 py-1.5 text-xs"
				style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
			>
				<option value="all">All Coaches</option>
				{#each coaches as c (c.id)}
					<option value={c.id}>{c.name}</option>
				{/each}
			</select>
		{/if}
	</div>

	{#if studentError}
		<p role="alert" class="text-xs font-medium text-red-700">{studentError}</p>
	{:else if studentMessage}
		<p class="text-xs font-medium" style="color: var(--accent-action);">{studentMessage}</p>
	{/if}

	{#if filtered.length === 0}
		<p class="py-6 text-center text-sm" style="color: var(--text-muted);">
			No {tab} assignments.
		</p>
	{:else}
		<ul class="space-y-2.5">
			{#each filtered as item (item.id)}
				{@const safe = sanitizeHomeworkHref(item.url)}
				<li
					class="flex flex-wrap items-center justify-between gap-3 rounded-md border px-4 py-3 text-xs"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle);"
				>
					<div class="min-w-0 space-y-1">
						<div class="flex flex-wrap items-center gap-2">
							{#if safe}
								<a
									href={safe.href}
									target={safe.external ? '_blank' : undefined}
									rel={safe.external ? 'noopener noreferrer' : undefined}
									class="inline-flex items-center gap-1.5 text-sm font-bold hover:underline"
									style="color: var(--text-primary);"
								>
									<span>{item.title}</span>
									{#if safe.external}
										<ExternalLink class="h-3.5 w-3.5" aria-hidden="true" />
									{/if}
								</a>
							{:else}
								<span class="text-sm font-bold" style="color: var(--text-primary);">{item.title}</span>
							{/if}
							<span class="inline-flex items-center gap-1 text-[11px] font-semibold" style="color: var(--text-muted);">
								<span
									class="h-2 w-2 rounded-full"
									style={`background-color: ${item.completedAt ? 'var(--accent-action)' : 'var(--accent-brand)'};`}
								></span>
								<span>{item.completedAt ? 'Completed' : item.isActive ? 'Active' : 'Archived'}</span>
							</span>
						</div>
						<p class="text-[11px]" style="color: var(--text-muted);">
							Coach: <strong style="color: var(--text-primary);">{item.coachDisplayName}</strong>
							{#if item.notes} · {item.notes}{/if}
						</p>
					</div>

					{#if item.isActive}
						<form method="POST" action="?/toggleCompletion" use:enhance>
							<input type="hidden" name="assignmentId" value={item.id} />
							<input type="hidden" name="completed" value={item.completedAt ? '0' : '1'} />
							<button
								type="submit"
								class="bv-btn inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold cursor-pointer"
								style={item.completedAt
									? 'background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-muted);'
									: 'background-color: var(--accent-action); border-color: var(--accent-action); color: #FFFDF8;'}
							>
								{#if item.completedAt}
									<RotateCcw class="h-3.5 w-3.5" aria-hidden="true" /><span>Reopen</span>
								{:else}
									<Check class="h-3.5 w-3.5" aria-hidden="true" /><span>Mark Complete</span>
								{/if}
							</button>
						</form>
					{/if}
				</li>
			{/each}
		</ul>
	{/if}
</section>
