<script lang="ts">
	import { enhance } from '$app/forms';
	import { Check, Copy, KeyRound, Link2, Unlink } from '@lucide/svelte';
	import type { ManagedStudentItem } from '$lib/server/dashboard/queries';

	let {
		coachId,
		myConnectCode,
		students,
		resetStudentId = '',
		resetError = '',
		resetSuccess = '',
		linkError = '',
		linkSuccess = ''
	}: {
		coachId: string;
		myConnectCode: string | null;
		students: ManagedStudentItem[];
		resetStudentId?: string;
		resetError?: string;
		resetSuccess?: string;
		linkError?: string;
		linkSuccess?: string;
	} = $props();

	let copied = $state(false);

	async function copyCode(): Promise<void> {
		if (!myConnectCode) return;
		try {
			await navigator.clipboard.writeText(myConnectCode);
			copied = true;
			setTimeout(() => (copied = false), 1500);
		} catch {
			copied = false;
		}
	}
</script>

<section
	class="rounded-lg border p-5 shadow-sm"
	style="background-color: var(--bg-card); border-color: var(--border-subtle);"
>
	<div class="flex flex-wrap items-center justify-between gap-2">
		<div class="flex items-center gap-2">
			<KeyRound class="h-5 w-5" style="color: var(--accent-brand);" aria-hidden="true" />
			<h2 class="text-base font-semibold" style="color: var(--text-primary);">
				Managed Students ({students.length})
			</h2>
		</div>

		{#if myConnectCode}
			<button
				type="button"
				onclick={copyCode}
				class="bv-btn inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-mono font-semibold cursor-pointer"
				style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--accent-brand);"
			>
				<span>My Code: {myConnectCode}</span>
				{#if copied}
					<Check class="h-3.5 w-3.5" aria-hidden="true" />
				{:else}
					<Copy class="h-3.5 w-3.5" aria-hidden="true" />
				{/if}
			</button>
		{/if}
	</div>

	<form method="POST" action="?/linkByCode" use:enhance class="mt-3 flex flex-wrap gap-2">
		<input
			name="connectCode"
			required
			maxlength="12"
			placeholder="Add existing user by code (e.g. BVSTD892)"
			aria-label="Student connect code"
			class="flex-1 rounded-md border px-3 py-1.5 font-mono text-xs uppercase"
			style="background-color: var(--bg-canvas); border-color: var(--border-subtle); color: var(--text-primary);"
		/>
		<button
			type="submit"
			class="bv-btn inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium cursor-pointer"
			style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
		>
			<Link2 class="h-3.5 w-3.5" aria-hidden="true" />
			<span>Send Request</span>
		</button>
	</form>
	{#if linkError}
		<p role="alert" class="mt-2 text-xs" style="color: var(--text-primary);">{linkError}</p>
	{/if}
	{#if linkSuccess}
		<p class="mt-2 text-xs font-medium" style="color: var(--accent-action);">{linkSuccess}</p>
	{/if}

	{#if students.length > 0}
		<ul class="mt-4 space-y-3">
			{#each students as student (student.id)}
				<li
					class="rounded-md border p-3"
					style="background-color: var(--bg-canvas); border-color: var(--border-subtle);"
				>
					<div class="flex flex-wrap items-center justify-between gap-2">
						<div class="flex items-center gap-2.5">
							<div
								class="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-xs font-bold text-[#FFFDF8]"
								style="background-color: var(--accent-brand); font-family: 'Fredoka', sans-serif;"
								aria-hidden="true"
							>
								{(student.displayName || student.username || 'S').trim().charAt(0).toUpperCase()}
							</div>
							<div>
								<p class="text-sm font-semibold" style="color: var(--text-primary);">
									{student.displayName}
								</p>
								<p class="text-xs font-mono" style="color: var(--text-muted);">@{student.username}</p>
							</div>
						</div>

						<div class="flex items-center gap-2">
							{#if resetStudentId === student.id && resetError}
								<span class="text-xs font-medium" style="color: var(--text-primary);">{resetError}</span>
							{:else if resetStudentId === student.id && resetSuccess}
								<span class="text-xs font-medium" style="color: var(--accent-action);">{resetSuccess}</span>
							{/if}

							<form method="POST" action="?/unlinkStudent" use:enhance>
								<input type="hidden" name="coachId" value={coachId} />
								<input type="hidden" name="studentId" value={student.id} />
								<button
									type="submit"
									class="bv-btn inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs cursor-pointer"
									style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-muted);"
								>
									<Unlink class="h-3 w-3" aria-hidden="true" />
									<span>Unlink</span>
								</button>
							</form>
						</div>
					</div>

					<form method="POST" action="?/resetPassword" use:enhance class="mt-2.5 flex gap-2">
						<input type="hidden" name="studentId" value={student.id} />
						<input
							name="newPassword"
							type="password"
							required
							minlength="8"
							placeholder="New password (8+ chars)"
							aria-label={`New password for ${student.displayName}`}
							class="w-full rounded-md border px-2.5 py-1 text-xs"
							style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
						/>
						<button
							type="submit"
							class="bv-btn shrink-0 rounded-md border px-3 py-1 text-xs font-medium cursor-pointer"
							style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
						>
							Reset Password
						</button>
					</form>

					<form method="POST" action="?/issueStudentRecoveryKey" use:enhance class="mt-2 flex justify-end">
						<input type="hidden" name="studentId" value={student.id} />
						<button
							type="submit"
							class="bv-btn rounded-md border px-2.5 py-1 text-[11px] font-medium cursor-pointer"
							style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--accent-brand);"
						>
							Issue Recovery Key
						</button>
					</form>
				</li>
			{/each}
		</ul>
	{:else}
		<p class="mt-4 text-sm" style="color: var(--text-muted);">No students assigned yet.</p>
	{/if}
</section>
