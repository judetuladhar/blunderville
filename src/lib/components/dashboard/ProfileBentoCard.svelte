<script lang="ts">
	import { ArrowUpRight, UserCircle } from '@lucide/svelte';
	import type { User } from '$lib/types/db';

	let { user }: { user: User } = $props();
</script>

<a
	href="/profile"
	class="bv-btn group flex flex-col justify-between rounded-lg border p-5 shadow-sm hover:shadow-md"
	style="background-color: var(--bg-card); border-color: var(--border-subtle);"
>
	<div>
		<div class="flex items-start justify-between gap-3">
			<div class="flex items-center gap-2.5">
				<UserCircle class="h-5 w-5" style="color: var(--accent-brand);" aria-hidden="true" />
				<h2 class="text-base font-semibold" style="color: var(--text-primary);">Profile</h2>
			</div>
			<ArrowUpRight class="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" style="color: var(--text-muted);" aria-hidden="true" />
		</div>

		<p class="mt-3 text-lg font-bold" style="color: var(--text-primary);">{user.displayName}</p>
		<p class="text-xs" style="color: var(--text-muted);">@{user.username}</p>

		<div class="mt-3 flex flex-wrap gap-1.5">
			{#if user.roles.isAdmin}
				<span
					class="rounded-md border px-2 py-0.5 text-xs font-medium"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--accent-brand);"
				>
					Admin
				</span>
			{/if}
			{#if user.roles.isCoach}
				<span
					class="rounded-md border px-2 py-0.5 text-xs font-medium"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--accent-action);"
				>
					Coach
				</span>
			{/if}
			{#if user.roles.isStudent}
				<span
					class="rounded-md border px-2 py-0.5 text-xs font-medium"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
				>
					Student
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
				External chess handles not linked yet
			</span>
		{/if}
	</div>
</a>
