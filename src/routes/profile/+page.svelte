<script lang="ts">
	import { ExternalLink } from '@lucide/svelte';
	import PageShellHeader from '$lib/components/layout/PageShellHeader.svelte';
	import CoachConsentCard from '$lib/components/profile/CoachConsentCard.svelte';
	import ExternalTelemetryPanel from '$lib/components/profile/ExternalTelemetryPanel.svelte';
	import ProfileSettingsForm from '$lib/components/profile/ProfileSettingsForm.svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let roleLabels = $derived.by(() => {
		const list: string[] = [];
		if (data.user.roles.isAdmin) list.push('Admin');
		if (data.user.roles.isCoach) list.push('Coach');
		if (data.user.roles.isStudent) list.push('Student');
		return list;
	});
</script>

<div class="min-h-screen px-4 py-6 sm:px-6">
	<PageShellHeader title="My Profile" subtitle={`@${data.user.username}`} />

	<main class="mx-auto mt-6 max-w-5xl space-y-5">
		<section
			class="flex flex-wrap items-center justify-between gap-4 rounded-lg border p-5 shadow-sm"
			style="background-color: var(--bg-card); border-color: var(--border-subtle);"
		>
			<div class="space-y-1">
				<div class="flex flex-wrap items-center gap-3">
					<h2 class="text-xl font-bold" style="color: var(--text-primary);">
						{data.user.displayName}
					</h2>
					<div class="flex flex-wrap items-center gap-2.5 text-xs font-semibold" style="color: var(--text-muted);">
						{#each roleLabels as role (role)}
							<span class="inline-flex items-center gap-1.5">
								<span class="h-2 w-2 rounded-full" style="background-color: var(--accent-brand);"></span>
								<span>{role}</span>
							</span>
						{/each}
					</div>
				</div>
				{#if data.user.bio}
					<p class="text-sm" style="color: var(--text-muted);">{data.user.bio}</p>
				{/if}
			</div>

			<div class="flex items-center gap-3">
				{#if data.telemetry.peakElo || data.user.selfReportedElo}
					<div class="text-right">
						<p class="text-[11px] uppercase" style="color: var(--text-muted);">Peak Elo</p>
						<p class="font-mono text-lg font-extrabold" style="color: var(--accent-brand);">
							{data.telemetry.peakElo ?? data.user.selfReportedElo}
						</p>
					</div>
				{/if}
				<a
					href={`/profile/${data.user.username}`}
					class="bv-btn inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
				>
					<span>Public View</span>
					<ExternalLink class="h-3.5 w-3.5" aria-hidden="true" />
				</a>
			</div>
		</section>

		<ExternalTelemetryPanel
			username={data.user.username}
			chesscomUsername={data.user.chesscomUsername}
			lichessUsername={data.user.lichessUsername}
			initialTelemetry={data.telemetry}
			canRefresh={true}
		/>

		<ProfileSettingsForm
			user={data.user}
			profileMessage={form?.profileMessage ?? null}
			profileError={form?.profileError ?? null}
			passwordMessage={form?.passwordMessage ?? null}
			passwordError={form?.passwordError ?? null}
		/>

		<CoachConsentCard
			coaches={data.connectedCoaches}
			consentMessage={form?.consentMessage ?? null}
		/>
	</main>
</div>
