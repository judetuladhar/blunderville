<script lang="ts">
	import { enhance } from '$app/forms';
	import { ShieldPlus } from '@lucide/svelte';
	import type { AdminUserItem } from '$lib/server/dashboard/queries';

	let {
		currentAdminId,
		users,
		coachError = '',
		coachSuccess = '',
		adminError = '',
		adminSuccess = ''
	}: {
		currentAdminId: string;
		users: AdminUserItem[];
		coachError?: string;
		coachSuccess?: string;
		adminError?: string;
		adminSuccess?: string;
	} = $props();

	let coaches = $derived(users.filter((u) => u.isCoach));
</script>

<section
	class="rounded-lg border p-5 shadow-sm lg:col-span-2"
	style="background-color: var(--bg-card); border-color: var(--border-subtle);"
>
	<div class="flex items-center gap-2">
		<ShieldPlus class="h-5 w-5" style="color: var(--accent-brand);" aria-hidden="true" />
		<h2 class="text-base font-semibold" style="color: var(--text-primary);">
			Admin: Coaches, Roles & Direct Links ({users.length} users)
		</h2>
	</div>

	{#if coachError || adminError}
		<p role="alert" class="mt-3 rounded-md border px-3 py-2 text-xs" style="background-color: var(--bg-elevated); border-color: var(--text-primary); color: var(--text-primary);">
			{coachError || adminError}
		</p>
	{/if}
	{#if coachSuccess || adminSuccess}
		<p class="mt-3 rounded-md border px-3 py-2 text-xs font-medium" style="background-color: var(--bg-elevated); border-color: var(--accent-action); color: var(--accent-action);">
			{coachSuccess || adminSuccess}
		</p>
	{/if}

	<form method="POST" action="?/createCoach" use:enhance class="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-4">
		<input
			name="username"
			required
			placeholder="coach_username"
			aria-label="Coach username"
			class="rounded-md border px-3 py-1.5 text-sm"
			style="background-color: var(--bg-canvas); border-color: var(--border-subtle); color: var(--text-primary);"
		/>
		<input
			name="displayName"
			required
			placeholder="Coach Display Name"
			aria-label="Coach display name"
			class="rounded-md border px-3 py-1.5 text-sm"
			style="background-color: var(--bg-canvas); border-color: var(--border-subtle); color: var(--text-primary);"
		/>
		<input
			name="password"
			type="password"
			required
			minlength="8"
			placeholder="Initial password"
			aria-label="Coach initial password"
			class="rounded-md border px-3 py-1.5 text-sm"
			style="background-color: var(--bg-canvas); border-color: var(--border-subtle); color: var(--text-primary);"
		/>
		<div class="flex items-center justify-between gap-2">
			<label class="inline-flex items-center gap-1.5 text-xs" style="color: var(--text-muted);">
				<input type="checkbox" name="alsoStudent" />
				<span>Dual role</span>
			</label>
			<button
				type="submit"
				class="bv-btn rounded-md px-3 py-1.5 text-sm font-semibold text-[#FFFDF8] cursor-pointer"
				style="background-color: var(--accent-brand);"
			>
				Create Coach
			</button>
		</div>
	</form>

	<form method="POST" action="?/adminLinkStudent" use:enhance class="mt-4 flex flex-wrap items-center gap-2 border-t pt-4" style="border-color: var(--border-subtle);">
		<span class="text-xs font-medium" style="color: var(--text-muted);">Assign Coach Link:</span>
		<select
			name="coachId"
			aria-label="Select coach"
			class="rounded-md border px-2.5 py-1.5 text-xs"
			style="background-color: var(--bg-canvas); border-color: var(--border-subtle); color: var(--text-primary);"
		>
			{#each coaches as coach (coach.id)}
				<option value={coach.id}>{coach.displayName} (@{coach.username})</option>
			{/each}
		</select>
		<select
			name="studentId"
			aria-label="Select student"
			class="rounded-md border px-2.5 py-1.5 text-xs"
			style="background-color: var(--bg-canvas); border-color: var(--border-subtle); color: var(--text-primary);"
		>
			{#each users as u (u.id)}
				<option value={u.id}>{u.displayName} (@{u.username})</option>
			{/each}
		</select>
		<button
			type="submit"
			class="bv-btn rounded-md border px-3 py-1.5 text-xs font-medium cursor-pointer"
			style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
		>
			Link Coach + Student
		</button>
	</form>

	<ul class="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
		{#each users as u (u.id)}
			<li
				class="flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-xs"
				style="background-color: var(--bg-canvas); border-color: var(--border-subtle);"
			>
				<div class="min-w-0">
					<p class="truncate font-semibold" style="color: var(--text-primary);">
						{u.displayName} <span class="font-normal" style="color: var(--text-muted);">@{u.username}</span>
					</p>
					<p style="color: var(--text-muted);">
						{u.isAdmin ? 'Admin · ' : ''}{u.isCoach ? 'Coach' : 'Student'}{u.connectCode ? ` · ${u.connectCode}` : ''}
					</p>
				</div>

				{#if u.id !== currentAdminId}
					<form method="POST" action="?/setCoachRole" use:enhance>
						<input type="hidden" name="targetUserId" value={u.id} />
						<input type="hidden" name="makeCoach" value={u.isCoach ? 'false' : 'true'} />
						<button
							type="submit"
							class="bv-btn rounded-md border px-2.5 py-1 font-medium cursor-pointer"
							style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
						>
							{u.isCoach ? 'Remove Coach' : 'Promote Coach'}
						</button>
					</form>
				{/if}
			</li>
		{/each}
	</ul>
</section>
