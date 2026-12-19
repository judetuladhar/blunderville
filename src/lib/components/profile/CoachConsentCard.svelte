<script lang="ts">
	import { enhance } from '$app/forms';
	import { ShieldCheck } from '@lucide/svelte';
	import type { ConnectedCoachConsent } from '$lib/types/profile';

	let {
		coaches,
		guardianPassword = '',
		consentMessage = null
	}: {
		coaches: ConnectedCoachConsent[];
		guardianPassword?: string;
		consentMessage?: string | null;
	} = $props();
</script>

<section
	class="space-y-3 rounded-lg border p-5 shadow-sm"
	style="background-color: var(--bg-card); border-color: var(--border-subtle);"
>
	<div class="flex items-center gap-2">
		<ShieldCheck class="h-4 w-4" style="color: var(--accent-brand);" aria-hidden="true" />
		<h2 class="text-base font-bold" style="color: var(--text-primary);">
			Coach Password-Reset Permissions
		</h2>
	</div>

	<p class="text-xs" style="color: var(--text-muted);">
		Choose which connected coaches are allowed to reset your password from their Roster. You can grant or revoke this anytime.
	</p>

	{#if consentMessage}
		<p class="text-xs font-medium" style="color: var(--accent-action);">{consentMessage}</p>
	{/if}

	{#if coaches.length === 0}
		<p class="text-xs" style="color: var(--text-muted);">No coaches connected to your account yet.</p>
	{:else}
		<ul class="space-y-2">
			{#each coaches as coach (coach.coachId)}
				<li
					class="flex flex-wrap items-center justify-between gap-3 rounded-md border px-3.5 py-2.5 text-xs"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle);"
				>
					<div>
						<a
							href={`/profile/${coach.coachUsername}`}
							class="font-semibold underline"
							style="color: var(--text-primary);"
						>
							{coach.coachDisplayName}
						</a>
						<span class="ml-1.5" style="color: var(--text-muted);">@{coach.coachUsername}</span>
					</div>

					<form method="POST" action="?/toggleResetConsent" use:enhance>
						<input type="hidden" name="coachId" value={coach.coachId} />
						<input type="hidden" name="allow" value={coach.allowPasswordReset ? '0' : '1'} />
						<input type="hidden" name="guardianPassword" value={guardianPassword} />
						<button
							type="submit"
							aria-pressed={coach.allowPasswordReset}
							class="bv-btn rounded-md border px-3 py-1 font-semibold cursor-pointer"
							style={coach.allowPasswordReset
								? 'background-color: var(--accent-action); border-color: var(--accent-action); color: #FFFDF8;'
								: 'background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);'}
						>
							{coach.allowPasswordReset ? 'Reset Allowed (Revoke)' : 'Allow Coach Reset'}
						</button>
					</form>
				</li>
			{/each}
		</ul>
	{/if}
</section>
