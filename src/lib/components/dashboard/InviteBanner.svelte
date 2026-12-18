<script lang="ts">
	import { enhance } from '$app/forms';
	import { BellRing, X } from '@lucide/svelte';
	import type { PendingInvite } from '$lib/server/dashboard/queries';

	let { invites }: { invites: PendingInvite[] } = $props();
</script>

{#if invites.length > 0}
	<div class="flex flex-col gap-2" aria-label="Classroom invitations">
		{#each invites as invite (invite.classroomId)}
			<div
				class="flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-2.5 shadow-sm"
				style="background-color: var(--bg-card); border-color: var(--accent-action);"
			>
				<div class="flex items-center gap-2.5 text-sm">
					<BellRing class="h-4 w-4 shrink-0" style="color: var(--accent-action);" aria-hidden="true" />
					<p style="color: var(--text-primary);">
						<strong>{invite.coachDisplayName}</strong> invited you to
						<strong>{invite.title}</strong>
						{#if invite.joinCode}
							<span
								class="ml-1.5 rounded-md border px-1.5 py-0.5 font-mono text-xs font-semibold"
								style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--accent-brand);"
							>
								{invite.joinCode}
							</span>
						{/if}
					</p>
				</div>

				<div class="flex items-center gap-2">
					<form method="POST" action="?/acceptInvite" use:enhance>
						<input type="hidden" name="classroomId" value={invite.classroomId} />
						<button
							type="submit"
							class="bv-btn rounded-md px-3 py-1.5 text-xs font-semibold text-[#FFFDF8] cursor-pointer"
							style="background-color: var(--accent-action);"
						>
							Join Now
						</button>
					</form>
					<form method="POST" action="?/dismissInvite" use:enhance>
						<input type="hidden" name="classroomId" value={invite.classroomId} />
						<button
							type="submit"
							aria-label={`Dismiss invite to ${invite.title}`}
							class="bv-btn inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-medium cursor-pointer"
							style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-muted);"
						>
							<X class="h-3.5 w-3.5" aria-hidden="true" />
							<span>Dismiss</span>
						</button>
					</form>
				</div>
			</div>
		{/each}
	</div>
{/if}
