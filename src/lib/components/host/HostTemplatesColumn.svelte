<script lang="ts">
	import { BookOpen, ChevronDown, ChevronRight, ExternalLink, PlusCircle } from '@lucide/svelte';
	import type { HostClassroomOption } from '$lib/server/host/service';
	import type { StudentMoveVisibility } from '$lib/types/db';

	let {
		classrooms,
		selectedClassroomId,
		onSelectNew,
		onSelectClassroom
	}: {
		classrooms: HostClassroomOption[];
		selectedClassroomId: string | null;
		onSelectNew: () => void;
		onSelectClassroom: (classroom: HostClassroomOption) => void;
	} = $props();

	function visibilityLabel(mode: StudentMoveVisibility): string {
		if (mode === 'full') return 'Moves: Full';
		if (mode === 'hidden') return 'Moves: Hidden';
		return 'Moves: Played Only';
	}

	function settingPills(c: HostClassroomOption): string[] {
		const s = c.settings;
		return [
			s.followCoachDefault ? 'Follow Coach: On' : 'Follow Coach: Off',
			visibilityLabel(s.studentMoveVisibility),
			s.allowStudentMoves ? 'Student Moves: On' : 'Student Moves: Locked',
			s.guestCanMove ? 'Guest Moves: On' : 'Guest Moves: Locked',
			s.allowStudentNotations ? 'Notations: On' : 'Notations: Locked',
			s.allowEngineEval ? 'Engine: On' : 'Engine: Off',
			s.allowOpeningsDb ? 'Openings: On' : 'Openings: Off',
			s.freeEditMode ? 'Free-Edit: On' : 'Free-Edit: Off'
		];
	}
</script>

<section
	class="flex flex-col gap-3 rounded-lg border p-5 shadow-sm"
	style="background-color: var(--bg-card); border-color: var(--border-subtle);"
>
	<div class="flex items-center justify-between gap-2">
		<h2 class="text-sm font-bold uppercase tracking-wide" style="color: var(--text-muted);">
			2. Prepared &amp; Past Classrooms
		</h2>
		<span class="text-xs" style="color: var(--text-muted);">{classrooms.length} saved</span>
	</div>

	<button
		type="button"
		onclick={onSelectNew}
		aria-pressed={selectedClassroomId === null}
		class="bv-btn flex w-full items-center justify-between gap-2 rounded-md border px-3 py-2.5 text-left text-sm font-semibold cursor-pointer"
		style={selectedClassroomId === null
			? 'background-color: var(--bg-elevated); border-color: var(--accent-action); color: var(--text-primary);'
			: 'background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);'}
	>
		<span class="inline-flex items-center gap-2">
			<PlusCircle class="h-4 w-4" style="color: var(--accent-action);" aria-hidden="true" />
			<span>Start Fresh / Blank Room</span>
		</span>
		<span class="text-xs font-normal" style="color: var(--text-muted);">New Chapter 1</span>
	</button>

	<div class="max-h-[430px] space-y-2 overflow-y-auto pr-0.5">
		{#if classrooms.length === 0}
			<div
				class="rounded-md border p-4 text-xs"
				style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-muted);"
			>
				No prepared or previous classrooms yet. Launch a fresh room or build one in
				<a href="/prep" class="underline" style="color: var(--accent-brand);">Prep Studio</a>.
			</div>
		{:else}
			{#each classrooms as classroom (classroom.id)}
				{@const isSelected = selectedClassroomId === classroom.id}
				<div
					class="rounded-md border transition-colors duration-150"
					style={isSelected
						? 'background-color: var(--bg-elevated); border-color: var(--accent-brand);'
						: 'background-color: var(--bg-elevated); border-color: var(--border-subtle);'}
				>
					<button
						type="button"
						onclick={() => onSelectClassroom(classroom)}
						aria-expanded={isSelected}
						class="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left cursor-pointer"
					>
						<div class="min-w-0 flex-1">
							<div class="flex flex-wrap items-center gap-1.5">
								<span class="truncate text-sm font-semibold" style="color: var(--text-primary);">
									{classroom.title}
								</span>
								<span class="inline-flex items-center gap-1 text-[10px] font-semibold uppercase" style="color: var(--text-muted);">
									<span
										class="h-1.5 w-1.5 rounded-full"
										style={classroom.status === 'live'
											? 'background-color: var(--accent-action);'
											: classroom.status === 'draft'
												? 'background-color: #d97706;'
												: 'background-color: var(--text-muted);'}
									></span>
									<span>{classroom.status}</span>
								</span>
							</div>
							<div class="mt-0.5 flex flex-wrap items-center gap-2 text-xs" style="color: var(--text-muted);">
								<span>{classroom.chapters.length} chapter{classroom.chapters.length === 1 ? '' : 's'}</span>
								{#if classroom.joinCode}
									<span class="font-mono">{classroom.joinCode}</span>
								{/if}
							</div>
						</div>
						{#if isSelected}
							<ChevronDown class="h-4 w-4 shrink-0" style="color: var(--accent-brand);" aria-hidden="true" />
						{:else}
							<ChevronRight class="h-4 w-4 shrink-0" style="color: var(--text-muted);" aria-hidden="true" />
						{/if}
					</button>

					{#if isSelected}
						<div
							class="space-y-3 border-t px-3 py-3 text-xs"
							style="border-color: var(--border-subtle);"
						>
							<div>
								<p class="mb-1 font-semibold" style="color: var(--text-primary);">
									Chapters ({classroom.chapters.length})
								</p>
								{#if classroom.chapters.length === 0}
									<p style="color: var(--text-muted);">No chapters saved yet.</p>
								{:else}
									<ol class="space-y-0.5" style="color: var(--text-muted);">
										{#each classroom.chapters.slice(0, 6) as ch, idx (ch.id)}
											<li class="flex items-center gap-1.5 truncate">
												<BookOpen class="h-3 w-3 shrink-0" aria-hidden="true" />
												<span class="truncate">{idx + 1}. {ch.title}</span>
											</li>
										{/each}
										{#if classroom.chapters.length > 6}
											<li class="italic">+{classroom.chapters.length - 6} more chapters</li>
										{/if}
									</ol>
								{/if}
							</div>

							<div>
								<p class="mb-1 font-semibold" style="color: var(--text-primary);">
									Saved Room Settings
								</p>
								<div class="flex flex-wrap gap-1">
									{#each settingPills(classroom) as pill (pill)}
										<span
											class="rounded-md border px-1.5 py-0.5 text-[11px]"
											style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-muted);"
										>
											{pill}
										</span>
									{/each}
								</div>
							</div>

							<div class="pt-0.5">
								<a
									href={`/prep/${classroom.id}`}
									class="inline-flex items-center gap-1 font-semibold underline"
									style="color: var(--accent-brand);"
								>
									<span>Edit in Prep Studio</span>
									<ExternalLink class="h-3 w-3" aria-hidden="true" />
								</a>
							</div>
						</div>
					{/if}
				</div>
			{/each}
		{/if}
	</div>
</section>
