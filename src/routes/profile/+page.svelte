<script lang="ts">
	import { enhance } from '$app/forms';
	import { ExternalLink, Lock, Settings } from '@lucide/svelte';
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

	let initialChar = $derived((data.user.displayName || data.user.username || 'B').trim().charAt(0).toUpperCase());
</script>

<div class="min-h-screen px-4 py-6 sm:px-6">
	<PageShellHeader title="My Profile" subtitle={`@${data.user.username}`} />

	<main class="mx-auto mt-6 max-w-5xl space-y-5">
		<section
			class="flex flex-wrap items-center justify-between gap-4 rounded-lg border p-5 shadow-sm"
			style="background-color: var(--bg-card); border-color: var(--border-subtle);"
		>
			<div class="flex min-w-0 items-center gap-4">
				<div
					class="flex h-12 w-12 shrink-0 items-center justify-center rounded-md text-xl font-bold text-[#FFFDF8]"
					style="background-color: var(--accent-brand); font-family: 'Fredoka', sans-serif;"
					aria-hidden="true"
				>
					{initialChar}
				</div>
				<div class="min-w-0 space-y-1">
					<div class="flex flex-wrap items-center gap-2.5">
						<h2 class="truncate text-xl font-bold" style="color: var(--text-primary);">
							{data.user.displayName}
						</h2>
						<span class="text-xs font-mono" style="color: var(--text-muted);">@{data.user.username}</span>
						<div class="flex flex-wrap items-center gap-2 text-xs font-semibold" style="color: var(--text-muted);">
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
			</div>

			<div class="flex flex-wrap items-center gap-2">
				<a
					href={`/profile/${encodeURIComponent(data.user.username)}`}
					class="bv-btn inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
				>
					<span>Public profile</span>
					<ExternalLink class="h-3 w-3" aria-hidden="true" />
				</a>
				<button
					type="button"
					onclick={() => (editOpen = !editOpen)}
					aria-expanded={editOpen}
					class="bv-btn inline-flex items-center gap-1.5 rounded-md bg-[#185A3F] px-3.5 py-1.5 text-xs font-semibold text-[#FFFDF8] hover:bg-[#1F6E4E] cursor-pointer"
				>
					<Settings class="h-3.5 w-3.5" aria-hidden="true" />
					<span>{editOpen ? 'Close settings' : 'Edit profile'}</span>
				</button>
			</div>
		</section>

		<div class="grid grid-cols-1 items-start gap-5 lg:grid-cols-[1.5fr_1fr]">
			<div class="space-y-5">
				<ExternalTelemetryPanel
					username={data.user.username}
					chesscomUsername={data.user.chesscomUsername}
					lichessUsername={data.user.lichessUsername}
					chesstempoUsername={data.user.chesstempoUsername}
					chesstempoRatings={data.user.chesstempoRatings}
					initialTelemetry={data.telemetry}
					canRefresh={true}
					canPersistLichessCache={true}
					onOpenEdit={() => (editOpen = true)}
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
									class="bv-btn rounded-md bg-[#185A3F] px-4 py-1.5 text-xs font-semibold text-[#FFFDF8] hover:bg-[#1F6E4E] cursor-pointer"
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

						<section
							class="space-y-4 rounded-lg border p-5 shadow-sm"
							style="background-color: var(--bg-card); border-color: var(--border-subtle);"
						>
							<h2 class="text-base font-bold" style="color: var(--text-primary);">
								Board &amp; appearance preferences
							</h2>
							<BoardPreferencesPanel />
						</section>
					{/if}
				{/if}
			</div>

			<aside class="space-y-5">
				<section
					class="space-y-3 rounded-lg border p-5 shadow-sm"
					style="background-color: var(--bg-card); border-color: var(--border-subtle);"
				>
					<h2 class="text-base font-bold" style="color: var(--text-primary);">Account</h2>
					<dl class="space-y-2 text-xs">
						<div class="flex items-center justify-between gap-2 border-b pb-2" style="border-color: var(--border-subtle);">
							<dt style="color: var(--text-muted);">Connect code</dt>
							<dd class="font-mono font-semibold" style="color: var(--text-primary);">{data.user.connectCode}</dd>
						</div>
						<div class="flex items-center justify-between gap-2 border-b pb-2" style="border-color: var(--border-subtle);">
							<dt style="color: var(--text-muted);">Kid mode</dt>
							<dd class="inline-flex items-center gap-1.5 font-semibold" style="color: var(--text-primary);">
								<span class="h-2 w-2 rounded-full" style={`background-color: ${data.user.kidModeEnabled ? 'var(--accent-action)' : 'var(--text-muted)'};`}></span>
								<span>{data.user.kidModeEnabled ? 'Enabled' : 'Off'}</span>
							</dd>
						</div>
						<div class="flex items-center justify-between gap-2">
							<dt style="color: var(--text-muted);">Primary role</dt>
							<dd class="font-semibold" style="color: var(--text-primary);">{roleLabels[0] ?? 'Member'}</dd>
						</div>
					</dl>
				</section>

				{#if !data.user.kidModeEnabled || guardianUnlocked}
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
				{/if}
			</aside>
		</div>
	</main>
</div>
