<script lang="ts">
	import { enhance } from '$app/forms';
	import { Send, Trash2 } from '@lucide/svelte';
	import type { ConnectionDirectoryEntry, LiveCoachRoomOption } from '$lib/types/friends';

	let {
		entries,
		liveRooms,
		kidModeEnabled = false,
		directoryError = null,
		directoryMessage = null
	}: {
		entries: ConnectionDirectoryEntry[];
		liveRooms: LiveCoachRoomOption[];
		kidModeEnabled?: boolean;
		directoryError?: string | null;
		directoryMessage?: string | null;
	} = $props();

	let selectedRoomId = $state('');
	let confirmRemoveId = $state<string | null>(null);

	$effect(() => {
		if (!selectedRoomId && liveRooms.length > 0) {
			selectedRoomId = liveRooms[0].id;
		}
	});
</script>

<section
	class="space-y-3 rounded-lg border p-5 shadow-sm"
	style="background-color: var(--bg-card); border-color: var(--border-subtle);"
>
	<div class="flex flex-wrap items-center justify-between gap-2">
		<h2 class="text-base font-bold" style="color: var(--text-primary);">
			Connections ({entries.length})
		</h2>
		{#if liveRooms.length > 1}
			<label class="flex items-center gap-1.5 text-xs" style="color: var(--text-muted);">
				<span>Invite room:</span>
				<select
					bind:value={selectedRoomId}
					class="rounded-md border px-2 py-1 text-xs"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
				>
					{#each liveRooms as room (room.id)}
						<option value={room.id}>{room.title} ({room.joinCode})</option>
					{/each}
				</select>
			</label>
		{/if}
	</div>

	{#if directoryError}
		<p role="alert" class="text-xs font-medium text-red-700">{directoryError}</p>
	{:else if directoryMessage}
		<p class="text-xs font-medium" style="color: var(--accent-action);">{directoryMessage}</p>
	{/if}

	{#if entries.length === 0}
		<p class="py-6 text-center text-sm" style="color: var(--text-muted);">
			No matching connections found.
		</p>
	{:else}
		<ul class="space-y-2">
			{#each entries as entry (entry.id)}
				<li
					class="bv-card-lift flex flex-wrap items-center justify-between gap-3 rounded-md border px-4 py-3 text-xs"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle);"
				>
					<div class="flex min-w-0 items-center gap-3">
						<div
							class="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-sm font-bold text-[#FFFDF8]"
							style="background-color: var(--accent-brand); font-family: 'Fredoka', sans-serif;"
							aria-hidden="true"
						>
							{(entry.displayName || entry.username || 'B').trim().charAt(0).toUpperCase()}
							<span
								class="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2"
								style={`border-color: var(--bg-elevated); background-color: ${entry.online ? 'var(--accent-action)' : 'var(--text-muted)'};`}
							></span>
						</div>
						<div class="min-w-0">
							<div class="flex flex-wrap items-center gap-2">
								<a
									href={`/profile/${entry.username}`}
									class="truncate text-sm font-bold hover:underline"
									style="color: var(--text-primary);"
								>
									{entry.displayName}
								</a>
								<span style="color: var(--text-muted);">@{entry.username}</span>
							</div>
							<div class="mt-0.5 flex flex-wrap items-center gap-3 text-[11px]" style="color: var(--text-muted);">
								<span>{entry.online ? 'Online' : 'Offline'}</span>
								{#if entry.elo !== null}
									<span class="font-mono font-semibold" style="color: var(--accent-brand);">
										Elo {entry.elo}
									</span>
								{/if}
								{#if entry.isFriend}
									<span class="inline-flex items-center gap-1">
										<span class="h-1.5 w-1.5 rounded-full" style="background-color: var(--accent-action);"></span>
										<span>Friend</span>
									</span>
								{/if}
								{#if entry.isMyCoach}
									<span class="inline-flex items-center gap-1">
										<span class="h-1.5 w-1.5 rounded-full" style="background-color: var(--accent-brand);"></span>
										<span>Coach</span>
									</span>
								{/if}
								{#if entry.isMyStudent}
									<span class="inline-flex items-center gap-1">
										<span class="h-1.5 w-1.5 rounded-full" style="background-color: var(--text-muted);"></span>
										<span>Student</span>
									</span>
								{/if}
							</div>
						</div>
					</div>

					<div class="flex flex-wrap items-center gap-2">
						{#if liveRooms.length > 0 && selectedRoomId}
							<form method="POST" action="?/inviteToLiveRoom" use:enhance>
								<input type="hidden" name="classroomId" value={selectedRoomId} />
								<input type="hidden" name="targetUserId" value={entry.id} />
								<button
									type="submit"
									class="bv-btn inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
									style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--accent-action);"
								>
									<Send class="h-3 w-3" aria-hidden="true" />
									<span>Invite to Live Room</span>
								</button>
							</form>
						{/if}

						{#if entry.isFriend}
							{#if kidModeEnabled && confirmRemoveId !== entry.id}
								<button
									type="button"
									onclick={() => (confirmRemoveId = entry.id)}
									class="bv-btn inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] cursor-pointer"
									style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-muted);"
								>
									<Trash2 class="h-3 w-3" aria-hidden="true" />
									<span>Remove</span>
								</button>
							{:else}
								<form method="POST" action="?/removeFriend" use:enhance class="flex items-center gap-1">
									<input type="hidden" name="targetUserId" value={entry.id} />
									{#if kidModeEnabled}
										<input
											name="guardianPassword"
											type="password"
											required
											placeholder="Guardian pw"
											class="w-28 rounded-md border px-2 py-1 text-[11px]"
											style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
										/>
									{/if}
									<button
										type="submit"
										class="bv-btn inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] cursor-pointer"
										style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-muted);"
									>
										<Trash2 class="h-3 w-3" aria-hidden="true" />
										<span>{kidModeEnabled ? 'Confirm' : 'Remove'}</span>
									</button>
								</form>
							{/if}
						{/if}
					</div>
				</li>
			{/each}
		</ul>
	{/if}
</section>
