<script lang="ts">
	import PageShellHeader from '$lib/components/layout/PageShellHeader.svelte';
	import AdminUsersCard from '$lib/components/roster/AdminUsersCard.svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
</script>

<div class="min-h-screen px-4 py-6 sm:px-6">
	<PageShellHeader
		title="Admin Console"
		subtitle="Create coach accounts, manage roles, and assign coach-student links"
	/>

	<main class="mx-auto mt-6 grid max-w-5xl grid-cols-1 gap-6">
		<AdminUsersCard
			currentAdminId={data.user.id}
			users={data.allUsers}
			coachError={form?.section === 'coach' ? (form.error ?? '') : ''}
			coachSuccess={form?.section === 'coach' ? (form.success ?? '') : ''}
			adminError={form?.section === 'admin' ? (form.error ?? '') : ''}
			adminSuccess={form?.section === 'admin' ? (form.success ?? '') : ''}
		/>
	</main>
</div>
