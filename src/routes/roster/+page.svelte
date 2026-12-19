<script lang="ts">
	import AdminUsersCard from '$lib/components/roster/AdminUsersCard.svelte';
	import CreateStudentCard from '$lib/components/roster/CreateStudentCard.svelte';
	import ManagedStudentsCard from '$lib/components/roster/ManagedStudentsCard.svelte';
	import PageShellHeader from '$lib/components/layout/PageShellHeader.svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
</script>

<div class="min-h-screen px-4 py-6 sm:px-6">
	<PageShellHeader
		title={data.user.roles.isAdmin ? 'Admin & Student Roster' : 'Student Roster'}
		subtitle="Manage accounts, connect codes, and coach-student links"
	/>

	<main class="mx-auto mt-6 grid max-w-5xl grid-cols-1 gap-6 lg:grid-cols-2">
		<CreateStudentCard
			error={form?.section === 'student' ? (form.error ?? '') : ''}
			success={form?.section === 'student' ? (form.success ?? '') : ''}
		/>

		<ManagedStudentsCard
			coachId={data.user.id}
			myConnectCode={data.user.connectCode}
			students={data.students}
			resetStudentId={form?.section === 'reset' ? (form.resetStudentId ?? '') : ''}
			resetError={form?.section === 'reset' ? (form.error ?? '') : ''}
			resetSuccess={form?.section === 'reset' ? (form.success ?? '') : ''}
			linkError={form?.section === 'link' ? (form.error ?? '') : ''}
			linkSuccess={form?.section === 'link' ? (form.success ?? '') : ''}
		/>

		{#if data.user.roles.isAdmin}
			<AdminUsersCard
				currentAdminId={data.user.id}
				users={data.allUsers}
				coachError={form?.section === 'coach' ? (form.error ?? '') : ''}
				coachSuccess={form?.section === 'coach' ? (form.success ?? '') : ''}
				adminError={form?.section === 'admin' ? (form.error ?? '') : ''}
				adminSuccess={form?.section === 'admin' ? (form.success ?? '') : ''}
			/>
		{/if}
	</main>
</div>
