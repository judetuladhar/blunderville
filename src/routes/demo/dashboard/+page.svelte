<script lang="ts">
	import { goto } from '$app/navigation';
	import { ArrowLeft, X } from '@lucide/svelte';
	import AnalysisBentoCard from '$lib/components/dashboard/AnalysisBentoCard.svelte';
	import CenterClassroomCard from '$lib/components/dashboard/CenterClassroomCard.svelte';
	import DailyPuzzleBentoCard from '$lib/components/dashboard/DailyPuzzleBentoCard.svelte';
	import DashboardGreetingBanner from '$lib/components/dashboard/DashboardGreetingBanner.svelte';
	import DashboardStatsRow from '$lib/components/dashboard/DashboardStatsRow.svelte';
	import FriendsBentoCard from '$lib/components/dashboard/FriendsBentoCard.svelte';
	import HomeworkBentoCard from '$lib/components/dashboard/HomeworkBentoCard.svelte';
	import InviteBanner from '$lib/components/dashboard/InviteBanner.svelte';
	import ProfileBentoCard from '$lib/components/dashboard/ProfileBentoCard.svelte';
	import ThemeToggle from '$lib/components/ui/ThemeToggle.svelte';
	import TourHelpButton from '$lib/components/ui/TourHelpButton.svelte';
	import {
		DEMO_DASHBOARD_PROFILES,
		type DemoDashboardPersona
	} from '$lib/demo/demoDashboardData';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	let persona = $state<DemoDashboardPersona>('emily');
	let previewNotice = $state('');
	let demoSolvedPersonas = $state<Record<DemoDashboardPersona, boolean>>({
		emily: false,
		adi: false
	});
	let dismissedInvites = $state<string[]>([]);
	let removedDemoRooms = $state<string[]>([]);

	let fixture = $derived(DEMO_DASHBOARD_PROFILES[persona]);
	let activeStreak = $derived.by(() => {
		const base = fixture.streak;
		if (!base.solvedToday && demoSolvedPersonas[persona]) {
			const nextPuzzleStreak = base.puzzleStreak + 1;
			return {
				...base,
				puzzleStreak: nextPuzzleStreak,
				longestPuzzleStreak: Math.max(base.longestPuzzleStreak, nextPuzzleStreak),
				solvedToday: true
			};
		}
		return base;
	});
	let visibleInvites = $derived(
		fixture.invites.filter((inv) => !dismissedInvites.includes(inv.classroomId))
	);
	let visibleCoachClassrooms = $derived(
		fixture.coachClassrooms.filter((c) => !removedDemoRooms.includes(c.id))
	);
	let visibleStudentHistory = $derived(
		fixture.studentHistory.filter((h) => !removedDemoRooms.includes(h.classroomId))
	);
	let classroomCount = $derived(
		fixture.activeRole === 'coach' ? visibleCoachClassrooms.length : visibleStudentHistory.length
	);
	let liveRoomsCount = $derived(
		fixture.activeRole === 'coach'
			? visibleCoachClassrooms.filter((c) => c.status === 'live').length
			: visibleStudentHistory.filter((c) => c.status === 'live').length
	);
	let homeworkCount = $derived(
		fixture.activeRole === 'coach'
			? fixture.coachHomeworkSummary.assignedCount
			: fixture.studentHomework.totalActiveCount
	);
	let connectionCount = $derived(
		fixture.activeRole === 'coach' ? fixture.friends.managedStudentCount : fixture.friends.totalCount
	);

	const ALLOWED_PREFIXES = ['/demo', '/about', '/how-it-works', '/qa'];

	function handlePreviewClick(event: MouseEvent): void {
		const target = event.target as HTMLElement | null;
		const anchor = target?.closest('a');
		if (!anchor) return;

		const href = anchor.getAttribute('href');
		if (!href || href.startsWith('mailto:')) return;

		if (href.startsWith('/rooms/OPERA1') || href.startsWith('/host?classroom=demo_room_opera')) {
			event.preventDefault();
			void goto('/demo');
			return;
		}

		const isAllowed = ALLOWED_PREFIXES.some(
			(prefix) => href === prefix || href.startsWith(`${prefix}?`) || href.startsWith(`${prefix}/`)
		);
		if (!isAllowed) {
			event.preventDefault();
			previewNotice =
				'Read-only preview: open the Demo Classroom to try live board tools, or sign in for full account workspaces.';
		}
	}

	function handlePreviewSubmit(event: SubmitEvent): void {
		event.preventDefault();
		event.stopPropagation();

		const form = event.target as HTMLFormElement | null;
		const action = form?.getAttribute('action') ?? '';
		const formData = form ? new FormData(form) : null;

		if (action.includes('acceptInvite')) {
			void goto('/demo');
			return;
		}

		if (action.includes('dismissInvite')) {
			const classroomId = String(formData?.get('classroomId') ?? '');
			if (classroomId && !dismissedInvites.includes(classroomId)) {
				dismissedInvites = [...dismissedInvites, classroomId];
			}
			return;
		}

		if (action.includes('deleteClassroom') || action.includes('removeHistory')) {
			const classroomId = String(formData?.get('classroomId') ?? '');
			if (classroomId && !removedDemoRooms.includes(classroomId)) {
				removedDemoRooms = [...removedDemoRooms, classroomId];
			}
			return;
		}

		if (action.includes('joinCode')) {
			const code = String(formData?.get('code') ?? '').trim().toUpperCase();
			if (code === 'OPERA1') {
				void goto('/demo');
				return;
			}
			previewNotice =
				'Read-only preview: enter OPERA1 or open the Demo Classroom to try the live board.';
			return;
		}

		previewNotice =
			'Read-only preview: form actions are disabled here so visitors never mutate database records.';
	}
</script>

<svelte:head>
	<title>Demo Dashboard Preview — Blunderville</title>
</svelte:head>

<div class="min-h-screen px-4 py-5 sm:px-6">
	<header class="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
		<div class="flex flex-wrap items-center gap-3">
			<a
				href="/demo"
				class="bv-btn inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium"
				style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
			>
				<ArrowLeft class="h-3.5 w-3.5" aria-hidden="true" />
				<span>Back to Demo Classroom</span>
			</a>

			<span
				class="inline-flex items-center gap-1.5 text-xs font-bold"
				style="color: var(--text-muted);"
			>
				<span class="h-2 w-2 rounded-full" style="background-color: var(--accent-action);"></span>
				<span>Demo dashboard (read-only preview)</span>
			</span>
		</div>

		<div data-tour="header-prefs" class="flex flex-wrap items-center gap-2">
			<div
				data-tour="demo-dash-toggle"
				role="group"
				aria-label="Viewing persona"
				class="grid grid-cols-2 gap-0.5 rounded-md border p-0.5 text-xs font-semibold"
				style="background-color: var(--bg-elevated); border-color: var(--border-subtle);"
			>
				{#each [['emily', 'Coach Emily'], ['adi', 'Student Adi']] as [key, label] (key)}
					<button
						type="button"
						onclick={() => {
							persona = key as DemoDashboardPersona;
							previewNotice = '';
						}}
						class="rounded-md px-2.5 py-1 cursor-pointer"
						style={persona === key
							? 'background-color: var(--accent-brand); color: #FFFDF8;'
							: 'color: var(--text-muted);'}
					>
						{label}
					</button>
				{/each}
			</div>

			<TourHelpButton />
			<ThemeToggle />
		</div>
	</header>

	{#if previewNotice}
		<div
			role="status"
			class="mx-auto mt-3 flex max-w-3xl flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-2 text-xs shadow-sm"
			style="background-color: var(--bg-card); border-color: var(--accent-brand); color: var(--text-primary);"
		>
			<span>{previewNotice}</span>
			<div class="flex items-center gap-2">
				<a
					href="/demo"
					class="bv-btn rounded-md bg-[#185A3F] px-2.5 py-1 font-semibold text-[#FFFDF8] hover:bg-[#1F6E4E]"
				>
					Open Demo Classroom
				</a>
				<button
					type="button"
					onclick={() => (previewNotice = '')}
					aria-label="Dismiss preview notice"
					class="rounded p-0.5 cursor-pointer"
					style="color: var(--text-muted);"
				>
					<X class="h-3.5 w-3.5" aria-hidden="true" />
				</button>
			</div>
		</div>
	{/if}

	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
	<main
		class="mx-auto mt-5 max-w-6xl space-y-4"
		onclick={handlePreviewClick}
		onsubmitcapture={handlePreviewSubmit}
	>
		{#if visibleInvites.length > 0}
			<InviteBanner invites={visibleInvites} />
		{/if}

		<DashboardGreetingBanner
			displayName={fixture.user.displayName}
			activeRole={fixture.activeRole}
			{classroomCount}
			{homeworkCount}
			{connectionCount}
			timeZone={data.timeZone}
			onJoinClassroomClick={() => {
				if (typeof document !== 'undefined') {
					const el = document.getElementById('dash-join-code') as HTMLInputElement | null;
					el?.focus();
				}
				previewNotice = 'Read-only preview: enter OPERA1 or click Open Demo Classroom to join.';
			}}
		/>

		<DashboardStatsRow
			streak={activeStreak}
			freezeNote={fixture.freezeNote ?? ''}
			activeRole={fixture.activeRole}
			{homeworkCount}
			{liveRoomsCount}
			{connectionCount}
			workspaceSnapshot={fixture.workspaceSnapshot}
		/>

		<div class="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] lg:items-start">
			<div class="space-y-4">
				<CenterClassroomCard
					user={fixture.user}
					activeRole={fixture.activeRole}
					onRoleChange={() => undefined}
					studentHistory={visibleStudentHistory}
					coachClassrooms={visibleCoachClassrooms}
					onOpenHistory={() => {
						previewNotice =
							'Read-only preview: full classroom history modal is available in signed-in accounts.';
					}}
				/>

				<div class="grid grid-cols-1 gap-4 md:grid-cols-2">
					<HomeworkBentoCard
						mode={fixture.activeRole}
						assignments={fixture.studentHomework.items}
						totalActiveCount={fixture.studentHomework.totalActiveCount}
						coachSummary={fixture.coachHomeworkSummary}
					/>
					<AnalysisBentoCard />
				</div>

				<FriendsBentoCard friends={fixture.friends} isCoach={fixture.user.roles.isCoach} />
			</div>

			<div class="space-y-4">
				<ProfileBentoCard user={fixture.user} />
				<DailyPuzzleBentoCard
					initialSolved={activeStreak.solvedToday}
					readOnlyDemo={true}
					onDemoSolved={() => {
						demoSolvedPersonas = { ...demoSolvedPersonas, [persona]: true };
					}}
				/>
			</div>
		</div>
	</main>
</div>
