<script lang="ts">
	import { enhance } from '$app/forms';
	import { Lock, Settings } from '@lucide/svelte';
	import PageShellHeader from '$lib/components/layout/PageShellHeader.svelte';
	import CoachConsentCard from '$lib/components/profile/CoachConsentCard.svelte';
	import ExternalTelemetryPanel from '$lib/components/profile/ExternalTelemetryPanel.svelte';
	import GuardianSafetyCard from '$lib/components/profile/GuardianSafetyCard.svelte';
	import ProfileSettingsForm from '$lib/components/profile/ProfileSettingsForm.svelte';
	import BoardPreferencesPanel from '$lib/components/ui/BoardPreferencesPanel.svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let editOpen = $state(false);
	let guardianDraft = $state('');
	let verifiedGuardianPw = $state('');
	let guardianUnlocked = $state(false);

	$effect(() => {
		if (
			form?.profileMessage ||
			form?.profileError ||
			form?.passwordMessage ||
			form?.passwordError ||
			form?.consentMessage ||
			form?.issuedRecoveryKey ||
			form?.safetyMessage ||
			form?.safetyError ||
			form?.guardianError
		) {
			editOpen = true;
		}
		if (form?.guardianUnlocked && guardianDraft) {
			verifiedGuardianPw = guardianDraft;
			guardianUnlocked = true;
			editOpen = true;
		}
		if (!data.user.kidModeEnabled) {
			guardianUnlocked = false;
			verifiedGuardianPw = '';
		}
	});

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

			<div class="flex flex-wrap items-center gap-2.5">
				{#if data.telemetry.peakElo || data.user.selfReportedElo}
					<div class="mr-2 text-right">
						<p class="text-[11px] uppercase" style="color: var(--text-muted);">Peak Elo</p>
						<p class="font-mono text-lg font-extrabold" style="color: var(--accent-brand);">
							{data.telemetry.peakElo ?? data.user.selfReportedElo}
						</p>
					</div>
				{/if}

				<button
					type="button"
					onclick={() => (editOpen = !editOpen)}
					aria-expanded={editOpen}
					class="bv-btn inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold text-[#FFFDF8] cursor-pointer"
					style="background-color: var(--accent-action);"
				>
					<Settings class="h-3.5 w-3.5" aria-hidden="true" />
					<span>{editOpen ? 'Close Settings' : 'Edit Profile'}</span>
				</button>
			</div>
		</section>

		<ExternalTelemetryPanel
			username={data.user.username}
			chesscomUsername={data.user.chesscomUsername}
			lichessUsername={data.user.lichessUsername}
			initialTelemetry={data.telemetry}
			canRefresh={true}
		/>

		{#if editOpen}
			{#if data.user.kidModeEnabled && !guardianUnlocked}
				<section
					class="space-y-3 rounded-lg border p-5 shadow-sm"
					style="background-color: var(--bg-card); border-color: var(--border-subtle);"
				>
					<div class="flex items-center gap-2">
						<Lock class="h-4 w-4" style="color: var(--accent-brand);" aria-hidden="true" />
						<h2 class="text-base font-bold" style="color: var(--text-primary);">
							Kid Mode Active: Adult / Guardian Unlock Required
						</h2>
					</div>
					<p class="text-xs" style="color: var(--text-muted);">
						Enter the Adult / Guardian password to edit profile handles, password, or safety settings.
					</p>
					<form method="POST" action="?/verifyGuardian" use:enhance class="flex flex-wrap items-center gap-2">
						<input
							name="guardianPassword"
							type="password"
							required
							bind:value={guardianDraft}
							placeholder="Adult / Guardian password"
							class="min-w-[220px] rounded-md border px-3 py-1.5 text-sm"
							style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
						/>
						<button
							type="submit"
							class="bv-btn rounded-md px-4 py-1.5 text-xs font-semibold text-[#FFFDF8] cursor-pointer"
							style="background-color: var(--accent-action);"
						>
							Unlock Settings
						</button>
					</form>
					{#if form?.guardianError}
						<p role="alert" class="text-xs font-medium text-red-700">{form.guardianError}</p>
					{/if}
				</section>
			{:else}
				<ProfileSettingsForm
					user={data.user}
					guardianPassword={verifiedGuardianPw}
					profileMessage={form?.profileMessage ?? null}
					profileError={form?.profileError ?? null}
					passwordMessage={form?.passwordMessage ?? null}
					passwordError={form?.passwordError ?? null}
				/>

				<GuardianSafetyCard
					user={data.user}
					guardianPassword={verifiedGuardianPw}
					issuedRecoveryKey={form?.issuedRecoveryKey ?? null}
					safetyMessage={form?.safetyMessage ?? null}
					safetyError={form?.safetyError ?? null}
				/>

				<CoachConsentCard
					coaches={data.connectedCoaches}
					guardianPassword={verifiedGuardianPw}
					consentMessage={form?.consentMessage ?? null}
				/>

				<section
					class="space-y-4 rounded-lg border p-5 shadow-sm"
					style="background-color: var(--bg-card); border-color: var(--border-subtle);"
				>
					<h2 class="text-base font-bold" style="color: var(--text-primary);">
						Board &amp; Appearance Preferences
					</h2>
					<BoardPreferencesPanel />
				</section>
			{/if}
		{/if}
	</main>
</div>
