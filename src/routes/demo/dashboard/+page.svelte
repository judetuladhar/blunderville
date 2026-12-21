<script lang="ts">
	import { goto } from '$app/navigation';
	import { ArrowLeft, X } from '@lucide/svelte';
	import AnalysisBentoCard from '$lib/components/dashboard/AnalysisBentoCard.svelte';
	import CenterClassroomCard from '$lib/components/dashboard/CenterClassroomCard.svelte';
	import DailyPuzzleBentoCard from '$lib/components/dashboard/DailyPuzzleBentoCard.svelte';
	import DashboardFooterSection from '$lib/components/dashboard/DashboardFooterSection.svelte';
	import DerpyMonumentBishop from '$lib/components/dashboard/DerpyMonumentBishop.svelte';
	import FriendsBentoCard from '$lib/components/dashboard/FriendsBentoCard.svelte';
	import HomeworkBentoCard from '$lib/components/dashboard/HomeworkBentoCard.svelte';
	import InviteBanner from '$lib/components/dashboard/InviteBanner.svelte';
	import ProfileBentoCard from '$lib/components/dashboard/ProfileBentoCard.svelte';
	import StreaksBentoCard from '$lib/components/dashboard/StreaksBentoCard.svelte';
	import ThemeToggle from '$lib/components/ui/ThemeToggle.svelte';
	import TourHelpButton from '$lib/components/ui/TourHelpButton.svelte';
	import {
		DEMO_DASHBOARD_PROFILES,
		type DemoDashboardPersona
	} from '$lib/demo/demoDashboardData';

	let persona = $state<DemoDashboardPersona>('emily');
	let previewNotice = $state('');

	let fixture = $derived(DEMO_DASHBOARD_PROFILES[persona]);

	const ALLOWED_PREFIXES = ['/demo', '/about', '/how-it-works', '/qa'];

	function handlePreviewClick(event: MouseEvent): void {
		const target = event.target as HTMLElement | null;
		const anchor = target?.closest('a');
		if (!anchor) return;

		const href = anchor.getAttribute('href');
		if (!href || href.startsWith('mailto:')) return;

		if (href.startsWith('/rooms/OPERA1')) {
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
		const form = event.target as HTMLFormElement | null;
		const action = form?.getAttribute('action') ?? '';
		if (action.includes('acceptInvite')) {
			event.preventDefault();
			void goto('/demo');
			return;
		}
		event.preventDefault();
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
				class="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide"
				style="color: var(--text-muted);"
			>
				<span class="h-2 w-2 rounded-full" style="background-color: var(--accent-action);"></span>
				<span>DEMO DASHBOARD (READ-ONLY PREVIEW)</span>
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
			class="mx-auto mt-3 flex max-w-3xl items-center justify-between gap-3 rounded-lg border px-4 py-2 text-xs shadow-sm"
			style="background-color: var(--bg-card); border-color: var(--accent-brand); color: var(--text-primary);"
		>
			<span>{previewNotice}</span>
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
	{/if}

	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
	<main
		class="mx-auto mt-5 max-w-6xl"
		onclick={handlePreviewClick}
		onsubmit={handlePreviewSubmit}
	>
		{#if fixture.invites.length > 0}
			<div class="mx-auto mb-4 max-w-3xl">
				<InviteBanner invites={fixture.invites} />
			</div>
		{/if}

		<div class="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:items-start">
			<div class="space-y-4">
				<ProfileBentoCard user={fixture.user} />
				<StreaksBentoCard streak={fixture.streak} freezeNote={fixture.freezeNote ?? ''} />
				<FriendsBentoCard friends={fixture.friends} isCoach={fixture.user.roles.isCoach} />
			</div>

			<div class="space-y-4">
				<CenterClassroomCard
					user={fixture.user}
					activeRole={fixture.activeRole}
					onRoleChange={() => undefined}
					studentHistory={fixture.studentHistory}
					coachClassrooms={fixture.coachClassrooms}
					onOpenHistory={() => {
						previewNotice =
							'Read-only preview: full classroom history modal is available in signed-in accounts.';
					}}
				/>
				<DerpyMonumentBishop />
			</div>

			<div class="space-y-4">
				<AnalysisBentoCard />
				<HomeworkBentoCard
					mode={fixture.activeRole}
					assignments={fixture.studentHomework.items}
					totalActiveCount={fixture.studentHomework.totalActiveCount}
					coachSummary={fixture.coachHomeworkSummary}
				/>
				<DailyPuzzleBentoCard
					initialSolved={fixture.streak.solvedToday}
					readOnlyDemo={true}
				/>
			</div>
		</div>

		<DashboardFooterSection fromParam="demo-dashboard" />
	</main>
</div>
