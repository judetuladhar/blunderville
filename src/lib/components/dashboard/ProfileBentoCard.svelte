<script lang="ts">
	import type { User } from '$lib/types/db';

	let { user }: { user: User } = $props();

	let initialChar = $derived((user.displayName || user.username || 'B').trim().charAt(0).toUpperCase());
</script>

<a
	href="/profile"
	class="bv-bento-card flex flex-col justify-between rounded-lg border p-5 shadow-sm"
>
	<div>
		<div class="flex items-center gap-3">
			<div
				class="flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-lg font-bold text-[#FFFDF8]"
				style="background-color: var(--accent-brand); font-family: 'Fredoka', sans-serif;"
				aria-hidden="true"
			>
				{initialChar}
			</div>
			<div class="min-w-0">
				<h2 class="truncate text-base font-bold" style="color: var(--text-primary);">{user.displayName}</h2>
				<p class="truncate text-xs font-mono" style="color: var(--text-muted);">@{user.username}</p>
			</div>
		</div>

		<div class="mt-3 flex flex-wrap gap-2 text-xs font-semibold" style="color: var(--text-muted);">
			{#if user.roles.isAdmin}
				<span class="inline-flex items-center gap-1.5">
					<span class="h-2 w-2 rounded-full" style="background-color: var(--accent-brand);"></span>
					<span>Admin</span>
				</span>
			{/if}
			{#if user.roles.isCoach}
				<span class="inline-flex items-center gap-1.5">
					<span class="h-2 w-2 rounded-full" style="background-color: var(--accent-action);"></span>
					<span>Coach</span>
				</span>
			{/if}
			{#if user.roles.isStudent}
				<span class="inline-flex items-center gap-1.5">
					<span class="h-2 w-2 rounded-full" style="background-color: var(--text-primary);"></span>
					<span>Student</span>
				</span>
			{/if}
		</div>
	</div>

	<div class="mt-4 flex flex-wrap gap-1.5 border-t pt-3" style="border-color: var(--border-subtle);">
		{#if user.chesscomUsername}
			<span
				class="rounded-md border px-2 py-0.5 text-xs font-medium"
				style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
			>
				Chess.com: {user.chesscomUsername}
			</span>
		{/if}
		{#if user.lichessUsername}
			<span
				class="rounded-md border px-2 py-0.5 text-xs font-medium"
				style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
			>
				Lichess: {user.lichessUsername}
			</span>
		{/if}
		{#if !user.chesscomUsername && !user.lichessUsername}
			<span class="text-xs" style="color: var(--text-muted);">
				Link Chess.com or Lichess on Profile
			</span>
		{/if}
	</div>
</a>
