<script lang="ts">
	import { Users } from '@lucide/svelte';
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
	data-tour="dash-friends"
	href="/friends"
	class="bv-bento-card flex flex-col justify-between rounded-lg border p-5 shadow-sm"
>
	<div>
		<div class="flex items-center justify-between gap-2">
			<div class="flex items-center gap-2.5">
				<Users class="h-5 w-5" style="color: var(--accent-action);" aria-hidden="true" />
				<h2 class="text-base font-semibold" style="color: var(--text-primary);">Friends</h2>
			</div>
			{#if friends.pendingRequestCount > 0}
				<span class="inline-flex items-center gap-1.5 text-xs font-semibold" style="color: var(--text-muted);">
					<span class="h-2 w-2 rounded-full" style="background-color: #d97706;"></span>
					<span>{friends.pendingRequestCount} pending</span>
				</span>
			{/if}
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
				No friends active in the last 5 minutes.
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
