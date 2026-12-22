<script lang="ts">
	import { enhance } from '$app/forms';
	import { LogOut, Shield, UserCheck, Users, X } from '@lucide/svelte';
	import AnalysisBentoCard from '$lib/components/dashboard/AnalysisBentoCard.svelte';
	import CenterClassroomCard from '$lib/components/dashboard/CenterClassroomCard.svelte';
	import ClassroomHistoryModal from '$lib/components/dashboard/ClassroomHistoryModal.svelte';
	import DailyPuzzleBentoCard from '$lib/components/dashboard/DailyPuzzleBentoCard.svelte';
	import DashboardGreetingBanner from '$lib/components/dashboard/DashboardGreetingBanner.svelte';
	import DashboardStatsRow from '$lib/components/dashboard/DashboardStatsRow.svelte';
	import FriendsBentoCard from '$lib/components/dashboard/FriendsBentoCard.svelte';
	import HomeworkBentoCard from '$lib/components/dashboard/HomeworkBentoCard.svelte';
	import InviteBanner from '$lib/components/dashboard/InviteBanner.svelte';
	import ProfileBentoCard from '$lib/components/dashboard/ProfileBentoCard.svelte';
	import ThemeToggle from '$lib/components/ui/ThemeToggle.svelte';
	import TourHelpButton from '$lib/components/ui/TourHelpButton.svelte';
	import type { UserStreakState } from '$lib/types/streaks';
	import type { ActionData, PageData } from './$types';

	const ROLE_STORAGE_KEY = 'blunderville-dashboard-role';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let isDualRole = $derived(data.user.roles.isCoach && data.user.roles.isStudent);
	let activeRole = $state<'coach' | 'student'>('student');
	let historyOpen = $state(false);
	let streakState = $state<UserStreakState | null>(null);

	$effect(() => {
		streakState = data.streak;
	});

	let activeStreak = $derived(streakState ?? data.streak);
	let classroomCount = $derived(
		activeRole === 'coach' ? data.coachClassrooms.length : data.studentHistory.length
	);
	let liveRoomsCount = $derived(
		activeRole === 'coach'
			? data.coachClassrooms.filter((c) => c.status === 'live').length
			: data.studentHistory.filter((c) => c.status === 'live').length
	);
	let homeworkCount = $derived(
		activeRole === 'coach'
			? data.coachHomeworkSummary.assignedCount
			: data.studentHomework.totalActiveCount
	);
	let connectionCount = $derived(
		activeRole === 'coach' ? data.friends.managedStudentCount : data.friends.totalCount
	);

	$effect(() => {
		if (!isDualRole) {
			activeRole = data.user.roles.isCoach ? 'coach' : 'student';
			return;
		}
		if (typeof window !== 'undefined') {
			try {
				const saved = window.localStorage.getItem(ROLE_STORAGE_KEY);
				activeRole = saved === 'student' ? 'student' : 'coach';
			} catch {
				activeRole = 'coach';
			}
		}
	});

	function handleRoleChange(nextRole: 'coach' | 'student'): void {
		activeRole = nextRole;
		if (typeof window !== 'undefined') {
			try {
				window.localStorage.setItem(ROLE_STORAGE_KEY, nextRole);
			} catch {
				// Ignore storage errors
			}
		}
	}

	function focusJoinCodeInput(): void {
		if (typeof document === 'undefined') return;
		const el = document.getElementById('dash-join-code') as HTMLInputElement | null;
		if (el) {
			el.scrollIntoView({ behavior: 'smooth', block: 'center' });
			el.focus();
		}
	}
</script>

<div class="min-h-screen px-4 py-5 sm:px-6">
	<header class="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4">
		<div class="flex flex-wrap items-center gap-3">
			<span
				class="text-xl font-bold tracking-tight"
				style="color: var(--accent-brand); font-family: 'Fredoka', sans-serif;"
			>
				blunderville
			</span>
			{#if data.user.roles.isAdmin}
				<span
					class="inline-flex items-center gap-1.5 text-xs font-semibold"
					style="color: var(--text-muted);"
				>
					<span class="h-2 w-2 rounded-full" style="background-color: var(--accent-brand);"></span>
					<span>Admin</span>
				</span>
			{/if}
			{#if data.user.roles.isCoach || data.user.roles.isAdmin}
				<a
					href="/roster"
					class="bv-btn inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium"
					style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
				>
					<Users class="h-3.5 w-3.5" aria-hidden="true" />
					<span>Roster</span>
				</a>
			{/if}
			{#if data.user.roles.isAdmin}
				<a
					href="/admin"
					class="bv-btn inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium"
					style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--accent-brand);"
				>
					<Shield class="h-3.5 w-3.5" aria-hidden="true" />
					<span>Admin</span>
				</a>
			{/if}
		</div>

		<div data-tour="header-prefs" class="flex items-center gap-2">
			<TourHelpButton />
			<ThemeToggle />

			<form method="POST" action="/logout">
				<button
					type="submit"
					class="bv-btn inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium cursor-pointer"
					style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
				>
					<LogOut class="h-4 w-4" aria-hidden="true" />
					<span>Log Out</span>
				</button>
			</form>
		</div>
	</header>

	<div class="mx-auto mt-4 max-w-6xl space-y-2">
		<InviteBanner invites={data.invites} />

		{#each data.connectionRequests as req (req.id)}
			<div
				class="flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-2.5 shadow-sm"
				style="background-color: var(--bg-card); border-color: var(--accent-brand);"
			>
				<div class="flex items-center gap-2 text-sm" style="color: var(--text-primary);">
					<UserCheck class="h-4 w-4 shrink-0" style="color: var(--accent-brand);" aria-hidden="true" />
					<span>
						<strong>{req.requesterDisplayName}</strong> (@{req.requesterUsername}) sent a
						{req.kind === 'coach_student' ? 'coach-student' : 'friend'} request.
					</span>
				</div>
				<div class="flex items-center gap-2">
					<form method="POST" action="?/acceptConnection" use:enhance>
						<input type="hidden" name="requestId" value={req.id} />
						<button
							type="submit"
							class="bv-btn rounded-md bg-[#185A3F] px-3 py-1 text-xs font-semibold text-[#FFFDF8] cursor-pointer"
						>
							Accept
						</button>
					</form>
					<form method="POST" action="?/declineConnection" use:enhance>
						<input type="hidden" name="requestId" value={req.id} />
						<button
							type="submit"
							class="bv-btn inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer"
							style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-muted);"
						>
							<X class="h-3.5 w-3.5" aria-hidden="true" />
							<span>Decline</span>
						</button>
					</form>
				</div>
			</div>
		{/each}
	</div>

	<main class="mx-auto mt-5 max-w-6xl space-y-4">
		<DashboardGreetingBanner
			displayName={data.user.displayName}
			{activeRole}
			{classroomCount}
			{homeworkCount}
			{connectionCount}
			timeZone={data.timeZone}
			onJoinClassroomClick={focusJoinCodeInput}
		/>

		<DashboardStatsRow
			streak={activeStreak}
			{activeRole}
			{homeworkCount}
			{liveRoomsCount}
			{connectionCount}
			workspaceSnapshot={data.workspaceSnapshot}
		/>

		<div class="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] lg:items-start">
			<div class="space-y-4">
				<CenterClassroomCard
					user={data.user}
					{activeRole}
					onRoleChange={handleRoleChange}
					studentHistory={data.studentHistory}
					coachClassrooms={data.coachClassrooms}
					joinError={form?.joinError ?? ''}
					joinCodeValue={form?.code ?? ''}
					onOpenHistory={() => (historyOpen = true)}
				/>

				<div class="grid grid-cols-1 gap-4 md:grid-cols-2">
					<HomeworkBentoCard
						mode={activeRole}
						assignments={data.studentHomework.items}
						totalActiveCount={data.studentHomework.totalActiveCount}
						coachSummary={data.coachHomeworkSummary}
					/>
					<AnalysisBentoCard />
				</div>

				<FriendsBentoCard friends={data.friends} isCoach={data.user.roles.isCoach} />
			</div>

			<div class="space-y-4">
				<ProfileBentoCard user={data.user} />
				<DailyPuzzleBentoCard
					initialSolved={activeStreak.solvedToday}
					onStreakUpdated={(next) => (streakState = next)}
				/>
			</div>
		</div>
	</main>

	<ClassroomHistoryModal
		open={historyOpen}
		history={data.studentHistory}
		onClose={() => (historyOpen = false)}
	/>
</div>
