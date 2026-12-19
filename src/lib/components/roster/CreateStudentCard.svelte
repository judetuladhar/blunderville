<script lang="ts">
	import { enhance } from '$app/forms';
	import { UserPlus } from '@lucide/svelte';

	let {
		error = '',
		success = ''
	}: {
		error?: string;
		success?: string;
	} = $props();

	let kidModeChecked = $state(false);
</script>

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

	{#if error}
		<p role="alert" class="mt-3 rounded-md border px-3 py-2 text-xs" style="background-color: var(--bg-elevated); border-color: var(--text-primary); color: var(--text-primary);">
			{error}
		</p>
	{/if}
	{#if success}
		<p class="mt-3 rounded-md border px-3 py-2 text-xs font-medium" style="background-color: var(--bg-elevated); border-color: var(--accent-action); color: var(--accent-action);">
			{success}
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

		<div class="rounded-md border p-3 space-y-2" style="background-color: var(--bg-elevated); border-color: var(--border-subtle);">
			<label class="flex items-center gap-2 text-xs font-semibold cursor-pointer" style="color: var(--text-primary);">
				<input type="checkbox" name="kidModeEnabled" bind:checked={kidModeChecked} />
				<span>Enable Kid / Guardian Safety Mode</span>
			</label>
			{#if kidModeChecked}
				<div>
					<label for="st-guardian-pw" class="block text-xs font-medium" style="color: var(--text-muted);">
						Adult / Guardian Password (8+ chars)
					</label>
					<input
						id="st-guardian-pw"
						name="guardianPassword"
						type="password"
						required
						minlength="8"
						class="mt-1 w-full rounded-md border px-3 py-1.5 text-sm"
						style="background-color: var(--bg-canvas); border-color: var(--border-subtle); color: var(--text-primary);"
					/>
				</div>
			{/if}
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
