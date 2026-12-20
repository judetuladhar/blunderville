<script lang="ts">
	import CoachAssignmentsPanel from '$lib/components/homework/CoachAssignmentsPanel.svelte';
	import CoachHomeworkLibrary from '$lib/components/homework/CoachHomeworkLibrary.svelte';
	import StudentHomeworkView from '$lib/components/homework/StudentHomeworkView.svelte';
	import PageShellHeader from '$lib/components/layout/PageShellHeader.svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let activeView = $state<'coach' | 'student'>('coach');
	let initialized = $state(false);

	$effect(() => {
		if (!initialized) {
			activeView = data.user.roles.isCoach ? 'coach' : 'student';
			initialized = true;
		}
	});
</script>

<div class="min-h-screen px-4 py-6 sm:px-6">
	<PageShellHeader
		title="Homework"
		subtitle={activeView === 'coach'
			? 'Reusable resource library and student assignments'
			: 'All assigned studies, drills, and progress'}
	/>

	<main data-tour="homework-main" class="mx-auto mt-6 max-w-5xl space-y-5">
		{#if data.user.roles.isCoach && data.user.roles.isStudent}
			<div class="flex justify-center">
				<div
					class="inline-flex rounded-md border p-1 text-xs"
					style="background-color: var(--bg-card); border-color: var(--border-subtle);"
				>
					{#each [['coach', 'Coach Manager'], ['student', 'My Student Homework']] as [mode, label] (mode)}
						<button
							type="button"
							onclick={() => (activeView = mode as 'coach' | 'student')}
							class="rounded-md px-3 py-1.5 font-semibold cursor-pointer"
							style={activeView === mode
								? 'background-color: var(--accent-action); color: #FFFDF8;'
								: 'color: var(--text-muted);'}
						>
							{label}
						</button>
					{/each}
				</div>
			</div>
		{/if}

		{#if activeView === 'coach' && data.user.roles.isCoach}
			<div class="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
				<CoachHomeworkLibrary
					items={data.workspace.library}
					linkedStudents={data.workspace.linkedStudents}
					libraryError={form?.libraryError ?? null}
					libraryMessage={form?.libraryMessage ?? null}
				/>

				<CoachAssignmentsPanel
					assignments={data.workspace.coachAssignments}
					linkedStudents={data.workspace.linkedStudents}
					assignError={form?.assignError ?? null}
					assignMessage={form?.assignMessage ?? null}
				/>
			</div>
		{:else}
			<StudentHomeworkView
				assignments={data.workspace.studentAssignments}
				studentError={form?.studentError ?? null}
				studentMessage={form?.studentMessage ?? null}
			/>
		{/if}
	</main>
</div>
