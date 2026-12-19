<script lang="ts">
	import { ArrowUpRight, Users } from '@lucide/svelte';
	import type { FriendsSummary } from '$lib/server/dashboard/queries';

	let {
		friends,
		isCoach = false
	}: {
		friends: FriendsSummary;
		isCoach?: boolean;
	} = $props();

	let visibleOnline = $derived(friends.items.filter((f) => f.online).slice(0, 3));
</script>

<a
	href="/friends"
	class="bv-btn group flex flex-col justify-between rounded-lg border p-5 shadow-sm hover:shadow-md"
	style="background-color: var(--bg-card); border-color: var(--border-subtle);"
>
	<div>
		<div class="flex items-start justify-between gap-3">
			<div class="flex items-center gap-2.5">
				<Users class="h-5 w-5" style="color: var(--accent-action);" aria-hidden="true" />
				<h2 class="text-base font-semibold" style="color: var(--text-primary);">Friends</h2>
			</div>
			<ArrowUpRight class="h-4 w-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" style="color: var(--text-muted);" aria-hidden="true" />
		</div>

		<p class="mt-3 text-sm" style="color: var(--text-muted);">
			<strong style="color: var(--text-primary);">{friends.onlineCount}</strong> online now
		</p>

		{#if visibleOnline.length > 0}
			<ul class="mt-3 space-y-1.5">
				{#each visibleOnline as friend (friend.id)}
					<li class="flex items-center gap-2 text-sm" style="color: var(--text-primary);">
						<span
							class="h-2 w-2 shrink-0 rounded-full"
							style="background-color: var(--accent-action);"
							aria-hidden="true"
						></span>
						<span class="truncate">{friend.displayName}</span>
					</li>
				{/each}
			</ul>
		{:else}
			<p class="mt-3 text-xs" style="color: var(--text-muted);">
				No friends active in the last 10 minutes.
			</p>
		{/if}
	</div>

	<div
		class="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 border-t pt-3 text-xs"
		style="border-color: var(--border-subtle); color: var(--text-muted);"
	>
		<span>
			<strong style="color: var(--text-primary);">{friends.totalCount}</strong>
			{friends.totalCount === 1 ? 'Friend' : 'Friends'}
		</span>
		<span>
			<strong style="color: var(--text-primary);">{friends.coachStudentConnectionCount}</strong>
			{friends.coachStudentConnectionCount === 1 ? 'Connection' : 'Connections'}
		</span>
		{#if isCoach}
			<span>
				<strong style="color: var(--text-primary);">{friends.managedStudentCount}</strong>
				{friends.managedStudentCount === 1 ? 'Student' : 'Students'}
			</span>
		{/if}
	</div>
</a>
