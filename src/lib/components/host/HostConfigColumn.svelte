<script lang="ts">
	import { Globe, Lock, Search, UserPlus, X } from '@lucide/svelte';
	import type { InvitableStudent } from '$lib/server/host/service';
	import type { ClassroomVisibility, HostAccessPreset } from '$lib/types/db';

	let {
		title = $bindable(),
		description = $bindable(),
		visibility = $bindable(),
		accessPreset = $bindable(),
		selectedStudentIds = $bindable(),
		students
	}: {
		title: string;
		description: string;
		visibility: ClassroomVisibility;
		accessPreset: HostAccessPreset | 'keep';
		selectedStudentIds: string[];
		students: InvitableStudent[];
	} = $props();

	let studentQuery = $state('');

	let filteredStudents = $derived.by(() => {
		const q = studentQuery.trim().toLowerCase();
		if (!q) return students;
		return students.filter(
			(s) => s.displayName.toLowerCase().includes(q) || s.username.toLowerCase().includes(q)
		);
	});

	let selectedStudents = $derived(students.filter((s) => selectedStudentIds.includes(s.id)));

	function toggleStudent(id: string): void {
		if (selectedStudentIds.includes(id)) {
			selectedStudentIds = selectedStudentIds.filter((item) => item !== id);
		} else {
			selectedStudentIds = [...selectedStudentIds, id];
		}
	}
</script>

<section
	class="flex flex-col gap-4 rounded-lg border p-5 shadow-sm"
	style="background-color: var(--bg-card); border-color: var(--border-subtle);"
>
	<div>
		<h2 class="text-sm font-bold uppercase tracking-wide" style="color: var(--text-muted);">
			1. Room Details &amp; Invites
		</h2>
	</div>

	<div class="space-y-1.5">
		<label for="host-title" class="block text-xs font-semibold" style="color: var(--text-primary);">
			Classroom Title
		</label>
		<input
			id="host-title"
			name="title"
			type="text"
			required
			maxlength="120"
			bind:value={title}
			placeholder="e.g. Tuesday Endgame Tactics"
			class="w-full rounded-md border px-3 py-2 text-sm"
			style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
		/>
	</div>

	<div class="space-y-1.5">
		<label
			for="host-description"
			class="block text-xs font-semibold"
			style="color: var(--text-primary);"
		>
			Description
		</label>
		<textarea
			id="host-description"
			name="description"
			rows="3"
			maxlength="500"
			bind:value={description}
			placeholder="Optional lesson focus or homework review notes..."
			class="w-full resize-none rounded-md border px-3 py-2 text-sm"
			style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
		></textarea>
	</div>

	<div class="space-y-1.5">
		<span class="block text-xs font-semibold" style="color: var(--text-primary);">
			Room Visibility
		</span>
		<input type="hidden" name="visibility" value={visibility} />
		<div
			role="group"
			aria-label="Room visibility"
			class="grid grid-cols-2 gap-1 rounded-md border p-1"
			style="background-color: var(--bg-elevated); border-color: var(--border-subtle);"
		>
			<button
				type="button"
				onclick={() => (visibility = 'invite_only')}
				aria-pressed={visibility === 'invite_only'}
				class="bv-btn flex items-center justify-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
				style={visibility === 'invite_only'
					? 'background-color: var(--bg-card); color: var(--text-primary); box-shadow: 0 1px 2px rgba(0,0,0,0.06);'
					: 'color: var(--text-muted);'}
			>
				<Lock class="h-3.5 w-3.5" aria-hidden="true" />
				<span>Invite Only</span>
			</button>
			<button
				type="button"
				onclick={() => (visibility = 'public')}
				aria-pressed={visibility === 'public'}
				class="bv-btn flex items-center justify-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
				style={visibility === 'public'
					? 'background-color: var(--bg-card); color: var(--text-primary); box-shadow: 0 1px 2px rgba(0,0,0,0.06);'
					: 'color: var(--text-muted);'}
			>
				<Globe class="h-3.5 w-3.5" aria-hidden="true" />
				<span>Public</span>
			</button>
		</div>
	</div>

	<div class="space-y-1.5">
		<span class="block text-xs font-semibold" style="color: var(--text-primary);">
			Initial Student Access
		</span>
		<input type="hidden" name="accessPreset" value={accessPreset} />
		<div
			role="group"
			aria-label="Initial student access preset"
			class="grid grid-cols-3 gap-1 rounded-md border p-1"
			style="background-color: var(--bg-elevated); border-color: var(--border-subtle);"
		>
			{#each [
				['lock_all', 'Lock All'],
				['standard', 'Standard'],
				['unlock_all', 'Unlock All']
			] as [presetKey, label] (presetKey)}
				<button
					type="button"
					onclick={() => (accessPreset = presetKey as HostAccessPreset)}
					aria-pressed={accessPreset === presetKey}
					class="bv-btn rounded-md px-2 py-1.5 text-[11px] font-semibold cursor-pointer"
					style={accessPreset === presetKey
						? 'background-color: var(--bg-card); color: var(--text-primary); box-shadow: 0 1px 2px rgba(0,0,0,0.06);'
						: 'color: var(--text-muted);'}
				>
					{label}
				</button>
			{/each}
		</div>
	</div>

	<div class="space-y-2">
		<div class="flex items-center justify-between">
			<span class="inline-flex items-center gap-1.5 text-xs font-semibold" style="color: var(--text-primary);">
				<UserPlus class="h-3.5 w-3.5" aria-hidden="true" />
				<span>Direct Student Invites</span>
			</span>
			<span class="text-xs" style="color: var(--text-muted);">
				{selectedStudentIds.length} selected
			</span>
		</div>

		{#each selectedStudentIds as id (id)}
			<input type="hidden" name="inviteStudentIds" value={id} />
		{/each}

		{#if selectedStudents.length > 0}
			<div class="flex flex-wrap gap-1.5">
				{#each selectedStudents as student (student.id)}
					<button
						type="button"
						onclick={() => toggleStudent(student.id)}
						class="bv-btn inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium cursor-pointer"
						style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
					>
						<span>{student.displayName}</span>
						<X class="h-3 w-3" aria-hidden="true" />
					</button>
				{/each}
			</div>
		{/if}

		<div class="relative">
			<Search
				class="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2"
				style="color: var(--text-muted);"
				aria-hidden="true"
			/>
			<input
				type="search"
				bind:value={studentQuery}
				aria-label="Search students to invite"
				placeholder="Search your students..."
				class="w-full rounded-md border py-1.5 pl-8 pr-3 text-xs"
				style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
			/>
		</div>

		<div
			class="max-h-44 space-y-1 overflow-y-auto rounded-md border p-2"
			style="background-color: var(--bg-elevated); border-color: var(--border-subtle);"
		>
			{#if students.length === 0}
				<p class="px-1 py-2 text-xs" style="color: var(--text-muted);">
					No connected students yet. Add students in Roster or share the room code directly.
				</p>
			{:else if filteredStudents.length === 0}
				<p class="px-1 py-2 text-xs" style="color: var(--text-muted);">
					No students match "{studentQuery}".
				</p>
			{:else}
				{#each filteredStudents as student (student.id)}
					{@const checked = selectedStudentIds.includes(student.id)}
					<label
						class="flex cursor-pointer items-center justify-between gap-2 rounded-md px-2 py-1.5 text-xs hover:opacity-90"
						style={checked ? 'background-color: var(--bg-card);' : ''}
					>
						<span class="flex min-w-0 items-center gap-2">
							<input
								type="checkbox"
								{checked}
								onchange={() => toggleStudent(student.id)}
								class="h-3.5 w-3.5 rounded accent-[#2E7D5B]"
							/>
							<span class="truncate font-medium" style="color: var(--text-primary);">
								{student.displayName}
							</span>
							<span class="truncate" style="color: var(--text-muted);">
								@{student.username}
							</span>
						</span>
						<span
							class="shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] uppercase"
							style="border-color: var(--border-subtle); color: var(--text-muted);"
						>
							{student.relation}
						</span>
					</label>
				{/each}
			{/if}
		</div>
	</div>
</section>
