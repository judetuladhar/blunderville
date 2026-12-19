<script lang="ts">
	import { enhance } from '$app/forms';
	import HostConfigColumn from '$lib/components/host/HostConfigColumn.svelte';
	import HostLaunchColumn from '$lib/components/host/HostLaunchColumn.svelte';
	import HostTemplatesColumn from '$lib/components/host/HostTemplatesColumn.svelte';
	import PageShellHeader from '$lib/components/layout/PageShellHeader.svelte';
	import type { HostClassroomOption } from '$lib/server/host/service';
	import type { ClassroomVisibility, HostAccessPreset } from '$lib/types/db';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let initialSelected = $derived(
		data.selectedClassroomId
			? (data.classrooms.find((c) => c.id === data.selectedClassroomId) ?? null)
			: null
	);

	let selectedClassroomId = $state<string | null>(null);
	let title = $state('');
	let description = $state('');
	let visibility = $state<ClassroomVisibility>('invite_only');
	let accessPreset = $state<HostAccessPreset | 'keep'>('standard');
	let joinCode = $state('');
	let selectedStudentIds = $state<string[]>([]);
	let rerolling = $state(false);
	let submitting = $state(false);
	let clientError = $state<string | null>(null);
	let initializedForId = $state<string | null | undefined>(undefined);

	$effect(() => {
		if (initializedForId !== data.selectedClassroomId) {
			initializedForId = data.selectedClassroomId;
			if (initialSelected) {
				selectedClassroomId = initialSelected.id;
				title = initialSelected.title;
				description = initialSelected.description;
				visibility = initialSelected.visibility;
				joinCode = initialSelected.joinCode ?? data.initialJoinCode;
			} else {
				selectedClassroomId = null;
				title = '';
				description = '';
				visibility = 'invite_only';
				joinCode = data.initialJoinCode;
			}
		}
	});

	let selectedClassroom = $derived(
		selectedClassroomId ? (data.classrooms.find((c) => c.id === selectedClassroomId) ?? null) : null
	);

	let errorMessage = $derived(clientError ?? form?.error ?? null);

	function handleSelectNew(): void {
		selectedClassroomId = null;
		title = '';
		description = '';
		visibility = 'invite_only';
		joinCode = data.initialJoinCode;
		clientError = null;
	}

	function handleSelectClassroom(classroom: HostClassroomOption): void {
		selectedClassroomId = classroom.id;
		title = classroom.title;
		description = classroom.description;
		visibility = classroom.visibility;
		joinCode = classroom.joinCode ?? data.initialJoinCode;
		clientError = null;
	}

	async function handleReroll(): Promise<void> {
		if (rerolling) return;
		rerolling = true;
		clientError = null;
		try {
			const res = await fetch('/api/host/reroll-code', { method: 'POST' });
			const payload = (await res.json()) as { joinCode?: string; error?: string };
			if (!res.ok || !payload.joinCode) {
				clientError = payload.error ?? 'Could not reroll join code.';
				return;
			}
			joinCode = payload.joinCode;
		} catch {
			clientError = 'Network error while rerolling join code.';
		} finally {
			rerolling = false;
		}
	}
</script>

<div class="min-h-screen px-4 py-6 sm:px-6">
	<PageShellHeader title="Host Launchpad" subtitle="Configure and launch a live classroom" />

	<main class="mx-auto mt-6 max-w-7xl">
		<form
			method="POST"
			action="?/host"
			use:enhance={() => {
				submitting = true;
				clientError = null;
				return async ({ update }) => {
					submitting = false;
					await update();
				};
			}}
		>
			<input type="hidden" name="classroomId" value={selectedClassroomId ?? ''} />
			<input type="hidden" name="joinCode" value={joinCode} />

			<div class="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)_minmax(0,0.9fr)]">
				<HostConfigColumn
					bind:title
					bind:description
					bind:visibility
					bind:accessPreset
					bind:selectedStudentIds
					students={data.students}
				/>

				<HostTemplatesColumn
					classrooms={data.classrooms}
					{selectedClassroomId}
					onSelectNew={handleSelectNew}
					onSelectClassroom={handleSelectClassroom}
				/>

				<HostLaunchColumn
					{joinCode}
					{rerolling}
					{submitting}
					{selectedClassroom}
					{visibility}
					invitedCount={selectedStudentIds.length}
					{errorMessage}
					onReroll={handleReroll}
				/>
			</div>
		</form>
	</main>
</div>
