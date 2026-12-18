<script lang="ts">
	import { enhance } from '$app/forms';
	import { KeyRound, ShieldPlus, UserPlus } from '@lucide/svelte';
	import PageShellHeader from '$lib/components/layout/PageShellHeader.svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
</script>

<div class="min-h-screen px-4 py-6 sm:px-6">
	<PageShellHeader
		title={data.user.roles.isAdmin ? 'Admin & Student Roster' : 'Student Roster'}
		subtitle="Create accounts and manage student credentials"
	/>

	<main class="mx-auto mt-6 grid max-w-5xl grid-cols-1 gap-6 lg:grid-cols-2">
		<!-- Create Student Form -->
		<section
			class="rounded-lg border p-5 shadow-sm"
			style="background-color: var(--bg-card); border-color: var(--border-subtle);"
		>
			<div class="flex items-center gap-2">
				<UserPlus class="h-5 w-5" style="color: var(--accent-action);" aria-hidden="true" />
				<h2 class="text-base font-semibold" style="color: var(--text-primary);">
					Create Student Account
				</h2>
			</div>

			{#if form?.section === 'student' && form.error}
				<p role="alert" class="mt-3 rounded-md border px-3 py-2 text-xs" style="background-color: var(--bg-elevated); border-color: var(--text-primary); color: var(--text-primary);">
					{form.error}
				</p>
			{/if}
			{#if form?.section === 'student' && form.success}
				<p class="mt-3 rounded-md border px-3 py-2 text-xs font-medium" style="background-color: var(--bg-elevated); border-color: var(--accent-action); color: var(--accent-action);">
					{form.success}
				</p>
			{/if}

			<form method="POST" action="?/createStudent" use:enhance class="mt-4 space-y-3">
				<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
					<div>
						<label for="st-username" class="block text-xs font-medium" style="color: var(--text-muted);">
							Username
						</label>
						<input
							id="st-username"
							name="username"
							required
							placeholder="student_maya"
							class="mt-1 w-full rounded-md border px-3 py-1.5 text-sm"
							style="background-color: var(--bg-canvas); border-color: var(--border-subtle); color: var(--text-primary);"
						/>
					</div>
					<div>
						<label for="st-display" class="block text-xs font-medium" style="color: var(--text-muted);">
							Display Name
						</label>
						<input
							id="st-display"
							name="displayName"
							required
							placeholder="Maya Lin"
							class="mt-1 w-full rounded-md border px-3 py-1.5 text-sm"
							style="background-color: var(--bg-canvas); border-color: var(--border-subtle); color: var(--text-primary);"
						/>
					</div>
				</div>

				<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
					<div>
						<label for="st-password" class="block text-xs font-medium" style="color: var(--text-muted);">
							Initial Password (8+ chars)
						</label>
						<input
							id="st-password"
							name="password"
							type="password"
							required
							minlength="8"
							class="mt-1 w-full rounded-md border px-3 py-1.5 text-sm"
							style="background-color: var(--bg-canvas); border-color: var(--border-subtle); color: var(--text-primary);"
						/>
					</div>
					<div>
						<label for="st-parent" class="block text-xs font-medium" style="color: var(--text-muted);">
							Parent Email (optional)
						</label>
						<input
							id="st-parent"
							name="parentEmail"
							type="email"
							placeholder="parent@example.com"
							class="mt-1 w-full rounded-md border px-3 py-1.5 text-sm"
							style="background-color: var(--bg-canvas); border-color: var(--border-subtle); color: var(--text-primary);"
						/>
					</div>
				</div>

				<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
					<div>
						<label for="st-chesscom" class="block text-xs font-medium" style="color: var(--text-muted);">
							Chess.com Handle (optional)
						</label>
						<input
							id="st-chesscom"
							name="chesscomUsername"
							class="mt-1 w-full rounded-md border px-3 py-1.5 text-sm"
							style="background-color: var(--bg-canvas); border-color: var(--border-subtle); color: var(--text-primary);"
						/>
					</div>
					<div>
						<label for="st-lichess" class="block text-xs font-medium" style="color: var(--text-muted);">
							Lichess Handle (optional)
						</label>
						<input
							id="st-lichess"
							name="lichessUsername"
							class="mt-1 w-full rounded-md border px-3 py-1.5 text-sm"
							style="background-color: var(--bg-canvas); border-color: var(--border-subtle); color: var(--text-primary);"
						/>
					</div>
				</div>

				<button
					type="submit"
					class="bv-btn rounded-md px-4 py-2 text-sm font-semibold text-[#FFFDF8] cursor-pointer"
					style="background-color: var(--accent-action);"
				>
					Create Student
				</button>
			</form>
		</section>

		<!-- Managed Students List + 1-Click Password Reset -->
		<section
			class="rounded-lg border p-5 shadow-sm"
			style="background-color: var(--bg-card); border-color: var(--border-subtle);"
		>
			<div class="flex items-center gap-2">
				<KeyRound class="h-5 w-5" style="color: var(--accent-brand);" aria-hidden="true" />
				<h2 class="text-base font-semibold" style="color: var(--text-primary);">
					Managed Students ({data.students.length})
				</h2>
			</div>

			{#if data.students.length > 0}
				<ul class="mt-4 space-y-3">
					{#each data.students as student (student.id)}
						<li
							class="rounded-md border p-3"
							style="background-color: var(--bg-canvas); border-color: var(--border-subtle);"
						>
							<div class="flex flex-wrap items-center justify-between gap-2">
								<div>
									<p class="text-sm font-semibold" style="color: var(--text-primary);">
										{student.displayName}
									</p>
									<p class="text-xs" style="color: var(--text-muted);">@{student.username}</p>
								</div>
								{#if form?.section === 'reset' && form.resetStudentId === student.id && form.error}
									<span class="text-xs font-medium" style="color: var(--text-primary);">{form.error}</span>
								{:else if form?.section === 'reset' && form.resetStudentId === student.id && form.success}
									<span class="text-xs font-medium" style="color: var(--accent-action);">{form.success}</span>
								{/if}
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
						</li>
					{/each}
				</ul>
			{:else}
				<p class="mt-4 text-sm" style="color: var(--text-muted);">No students assigned yet.</p>
			{/if}
		</section>

		{#if data.user.roles.isAdmin}
			<section
				class="rounded-lg border p-5 shadow-sm lg:col-span-2"
				style="background-color: var(--bg-card); border-color: var(--border-subtle);"
			>
				<div class="flex items-center gap-2">
					<ShieldPlus class="h-5 w-5" style="color: var(--accent-brand);" aria-hidden="true" />
					<h2 class="text-base font-semibold" style="color: var(--text-primary);">
						Admin: Coach Accounts ({data.coaches.length})
					</h2>
				</div>

				{#if form?.section === 'coach' && form.error}
					<p role="alert" class="mt-3 rounded-md border px-3 py-2 text-xs" style="background-color: var(--bg-elevated); border-color: var(--text-primary); color: var(--text-primary);">
						{form.error}
					</p>
				{/if}
				{#if form?.section === 'coach' && form.success}
					<p class="mt-3 rounded-md border px-3 py-2 text-xs font-medium" style="background-color: var(--bg-elevated); border-color: var(--accent-action); color: var(--accent-action);">
						{form.success}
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
			</section>
		{/if}
	</main>
</div>
