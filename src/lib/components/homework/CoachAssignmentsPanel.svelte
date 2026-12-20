<script lang="ts">
	import { enhance } from '$app/forms';
	import { Archive, ArrowDown, ArrowUp, Check, ExternalLink, Pencil, Plus, RotateCcw, Trash2 } from '@lucide/svelte';
	import type { CoachHomeworkAssignmentItem, HomeworkLinkedStudent } from '$lib/types/homework';
	import { sanitizeHomeworkHref } from '$lib/utils/links';

	let {
		assignments,
		linkedStudents,
		assignError = null,
		assignMessage = null
	}: {
		assignments: CoachHomeworkAssignmentItem[];
		linkedStudents: HomeworkLinkedStudent[];
		assignError?: string | null;
		assignMessage?: string | null;
	} = $props();

	let selectedStudentId = $state('all');
	let statusTab = $state<'active' | 'archived'>('active');
	let directOpen = $state(false);
	let editingId = $state<string | null>(null);

	let visibleAssignments = $derived(
		assignments.filter((a) => {
			if (selectedStudentId !== 'all' && a.studentId !== selectedStudentId) return false;
			return statusTab === 'active' ? a.isActive : !a.isActive;
		})
	);
</script>

<section
	class="space-y-4 rounded-lg border p-5 shadow-sm"
	style="background-color: var(--bg-card); border-color: var(--border-subtle);"
>
	<div class="flex flex-wrap items-center justify-between gap-2">
		<div class="flex flex-wrap items-center gap-2">
			<h2 class="text-base font-bold" style="color: var(--text-primary);">
				Student Assignments ({visibleAssignments.length})
			</h2>
			<div class="flex items-center gap-1 rounded-md border p-0.5 text-xs" style="background-color: var(--bg-elevated); border-color: var(--border-subtle);">
				{#each [['active', 'Active'], ['archived', 'Archived']] as [tab, label] (tab)}
					<button
						type="button"
						onclick={() => (statusTab = tab as 'active' | 'archived')}
						class="rounded-md px-2.5 py-0.5 font-semibold cursor-pointer"
						style={statusTab === tab
							? 'background-color: var(--bg-card); color: var(--text-primary);'
							: 'color: var(--text-muted);'}
					>
						{label}
					</button>
				{/each}
			</div>
		</div>

		<div class="flex flex-wrap items-center gap-2">
			<select
				bind:value={selectedStudentId}
				aria-label="Filter by linked student"
				class="rounded-md border px-2.5 py-1.5 text-xs"
				style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
			>
				<option value="all">All Linked Students ({linkedStudents.length})</option>
				{#each linkedStudents as st (st.id)}
					<option value={st.id}>{st.displayName}</option>
				{/each}
			</select>

			<button
				type="button"
				onclick={() => (directOpen = !directOpen)}
				class="bv-btn inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-semibold text-[#FFFDF8] cursor-pointer"
				style="background-color: var(--accent-brand);"
			>
				<Plus class="h-3.5 w-3.5" aria-hidden="true" />
				<span>Quick Assign</span>
			</button>
		</div>
	</div>

	{#if assignError}
		<p role="alert" class="text-xs font-medium text-red-700">{assignError}</p>
	{:else if assignMessage}
		<p class="text-xs font-medium" style="color: var(--accent-action);">{assignMessage}</p>
	{/if}

	{#if directOpen}
		<form
			method="POST"
			action="?/createDirectAssignment"
			use:enhance={() => async ({ result, update }) => { if (result.type === 'success') directOpen = false; await update(); }}
			class="space-y-2.5 rounded-md border p-3.5 text-xs"
			style="background-color: var(--bg-elevated); border-color: var(--border-subtle);"
		>
			<div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
				<input name="title" type="text" required placeholder="Assignment title" class="rounded-md border px-2.5 py-1.5" style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);" />
				<input name="url" type="text" required placeholder="https://... or /analysis?study=..." class="rounded-md border px-2.5 py-1.5" style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);" />
			</div>
			<input name="notes" type="text" placeholder="Optional instructions for student..." class="w-full rounded-md border px-2.5 py-1.5" style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);" />
			{#if linkedStudents.length === 0}
				<p style="color: var(--text-muted);">No linked students available.</p>
			{:else}
				<div class="flex flex-wrap gap-3">
					{#each linkedStudents as st (st.id)}
						<label class="inline-flex items-center gap-1.5 cursor-pointer" style="color: var(--text-primary);">
							<input type="checkbox" name="studentIds" value={st.id} checked={selectedStudentId === st.id} />
							<span>{st.displayName}</span>
						</label>
					{/each}
				</div>
				<div class="flex justify-end gap-2">
					<button type="button" onclick={() => (directOpen = false)} class="rounded-md border px-2.5 py-1 cursor-pointer" style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-muted);">Cancel</button>
					<button type="submit" class="bv-btn rounded-md px-3 py-1 font-semibold text-[#FFFDF8] cursor-pointer" style="background-color: var(--accent-action);">Assign</button>
				</div>
			{/if}
		</form>
	{/if}

	{#if visibleAssignments.length === 0}
		<p class="py-6 text-center text-sm" style="color: var(--text-muted);">
			No {statusTab} assignments found.
		</p>
	{:else}
		<ul class="space-y-2">
			{#each visibleAssignments as item (item.id)}
				{@const safe = sanitizeHomeworkHref(item.url)}
				<li class="rounded-md border p-3.5 text-xs" style="background-color: var(--bg-elevated); border-color: var(--border-subtle);">
					{#if editingId === item.id}
						<form method="POST" action="?/updateAssignment" use:enhance={() => async ({ result, update }) => { if (result.type === 'success') editingId = null; await update(); }} class="space-y-2">
							<input type="hidden" name="assignmentId" value={item.id} />
							<div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
								<input name="title" type="text" required value={item.title} class="rounded-md border px-2 py-1" style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);" />
								<input name="url" type="text" required value={item.url} class="rounded-md border px-2 py-1" style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);" />
							</div>
							<input name="notes" type="text" value={item.notes} placeholder="Notes" class="w-full rounded-md border px-2 py-1" style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);" />
							<div class="flex justify-end gap-1.5">
								<button type="button" onclick={() => (editingId = null)} class="rounded-md border px-2.5 py-1 cursor-pointer" style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-muted);">Cancel</button>
								<button type="submit" class="rounded-md px-3 py-1 font-semibold text-[#FFFDF8] cursor-pointer" style="background-color: var(--accent-action);">Save</button>
							</div>
						</form>
					{:else}
						<div class="flex flex-wrap items-start justify-between gap-3">
							<div class="min-w-0 space-y-1">
								<div class="flex flex-wrap items-center gap-2">
									{#if safe}
										<a href={safe.href} target={safe.external ? '_blank' : undefined} rel={safe.external ? 'noopener noreferrer' : undefined} class="inline-flex items-center gap-1 text-sm font-bold hover:underline" style="color: var(--text-primary);">
											<span>{item.title}</span>
											{#if safe.external}<ExternalLink class="h-3 w-3" aria-hidden="true" />{/if}
										</a>
									{:else}
										<span class="text-sm font-bold" style="color: var(--text-primary);">{item.title}</span>
									{/if}
									<span class="inline-flex items-center gap-1 text-[11px] font-semibold" style="color: var(--text-muted);">
										<span class="h-2 w-2 rounded-full" style={`background-color: ${item.completedAt ? 'var(--accent-action)' : item.isActive ? 'var(--accent-brand)' : 'var(--text-muted)'};`}></span>
										<span>{item.completedAt ? 'Completed' : item.isActive ? 'Active' : 'Archived'}</span>
									</span>
								</div>
								<p class="text-[11px]" style="color: var(--text-muted);">
									Student: <strong style="color: var(--text-primary);">{item.studentDisplayName}</strong>
									{#if item.notes} · {item.notes}{/if}
								</p>
							</div>

							<div class="flex shrink-0 items-center gap-1">
								<form method="POST" action="?/reorderAssignment" use:enhance>
									<input type="hidden" name="assignmentId" value={item.id} />
									<input type="hidden" name="direction" value="up" />
									<button type="submit" aria-label="Move up" class="rounded-md border p-1 cursor-pointer" style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-muted);">
										<ArrowUp class="h-3 w-3" aria-hidden="true" />
									</button>
								</form>
								<form method="POST" action="?/reorderAssignment" use:enhance>
									<input type="hidden" name="assignmentId" value={item.id} />
									<input type="hidden" name="direction" value="down" />
									<button type="submit" aria-label="Move down" class="rounded-md border p-1 cursor-pointer" style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-muted);">
										<ArrowDown class="h-3 w-3" aria-hidden="true" />
									</button>
								</form>
								<button type="button" onclick={() => (editingId = item.id)} aria-label="Edit assignment" class="rounded-md border p-1 cursor-pointer" style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-muted);">
									<Pencil class="h-3 w-3" aria-hidden="true" />
								</button>
								<form method="POST" action="?/toggleAssignmentActive" use:enhance>
									<input type="hidden" name="assignmentId" value={item.id} />
									<input type="hidden" name="isActive" value={item.isActive ? '0' : '1'} />
									<button type="submit" aria-label={item.isActive ? 'Archive' : 'Activate'} class="rounded-md border p-1 cursor-pointer" style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-muted);">
										{#if item.isActive}<Archive class="h-3 w-3" aria-hidden="true" />{:else}<RotateCcw class="h-3 w-3" aria-hidden="true" />{/if}
									</button>
								</form>
								<form method="POST" action="?/deleteAssignment" use:enhance>
									<input type="hidden" name="assignmentId" value={item.id} />
									<button type="submit" aria-label="Delete assignment" class="rounded-md border p-1 cursor-pointer" style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-muted);">
										<Trash2 class="h-3 w-3" aria-hidden="true" />
									</button>
								</form>
							</div>
						</div>
					{/if}
				</li>
			{/each}
		</ul>
	{/if}
</section>
