<script lang="ts">
	import { enhance } from '$app/forms';
	import { BookOpen, GraduationCap, KeyRound, Play, PlusSquare, Users } from '@lucide/svelte';
	import type {
		ClassroomHistoryItem,
		CoachClassroomSummary
	} from '$lib/server/dashboard/queries';
	import type { User } from '$lib/types/db';

	let {
		user,
		activeRole,
		onRoleChange,
		studentHistory,
		coachClassrooms,
		joinError = '',
		joinCodeValue = '',
		onOpenHistory
	}: {
		user: User;
		activeRole: 'coach' | 'student';
		onRoleChange: (role: 'coach' | 'student') => void;
		studentHistory: ClassroomHistoryItem[];
		coachClassrooms: CoachClassroomSummary[];
		joinError?: string;
		joinCodeValue?: string;
		onOpenHistory: () => void;
	} = $props();

	let codeInput = $state('');

	$effect(() => {
		if (joinCodeValue) {
			codeInput = joinCodeValue;
		}
	});

	function handleCodeInput(event: Event): void {
		codeInput = (event.currentTarget as HTMLInputElement).value.toUpperCase();
	}
</script>

<section
	data-tour="dash-classrooms"
	class="flex flex-col justify-between rounded-lg border p-5 shadow-sm lg:col-start-2 lg:row-span-2 lg:row-start-1"
	style="background-color: var(--bg-card); border-color: var(--border-subtle);"
	aria-label="Classrooms workspace"
>
	<div>
		<div class="flex flex-wrap items-center justify-between gap-2">
			<h2 class="text-base font-semibold" style="color: var(--text-primary);">
				{activeRole === 'coach' ? 'Coach Studio' : 'My Classrooms'}
			</h2>

			{#if user.roles.isCoach && user.roles.isStudent}
				<div
					class="grid grid-cols-2 gap-1 rounded-md border p-0.5 text-xs font-medium"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle);"
					role="tablist"
					aria-label="Dashboard role view"
				>
					<button
						type="button"
						role="tab"
						aria-selected={activeRole === 'coach'}
						onclick={() => onRoleChange('coach')}
						class="bv-btn inline-flex items-center gap-1 rounded-md px-2.5 py-1 cursor-pointer"
						style={activeRole === 'coach'
							? 'background-color: var(--bg-card); color: var(--text-primary);'
							: 'color: var(--text-muted);'}
					>
						<GraduationCap class="h-3.5 w-3.5" aria-hidden="true" />
						<span>Coach</span>
					</button>
					<button
						type="button"
						role="tab"
						aria-selected={activeRole === 'student'}
						onclick={() => onRoleChange('student')}
						class="bv-btn inline-flex items-center gap-1 rounded-md px-2.5 py-1 cursor-pointer"
						style={activeRole === 'student'
							? 'background-color: var(--bg-card); color: var(--text-primary);'
							: 'color: var(--text-muted);'}
					>
						<BookOpen class="h-3.5 w-3.5" aria-hidden="true" />
						<span>Student</span>
					</button>
				</div>
			{/if}
		</div>

		{#if activeRole === 'student'}
			<form method="POST" action="?/joinCode" use:enhance class="mt-4 space-y-2.5">
				<label for="dash-join-code" class="block text-xs font-medium" style="color: var(--text-muted);">
					Join a live classroom with a 6-character code
				</label>
				{#if joinError}
					<p
						role="alert"
						class="rounded-md border px-2.5 py-1.5 text-xs"
						style="background-color: var(--bg-elevated); border-color: var(--text-primary); color: var(--text-primary);"
					>
						{joinError}
					</p>
				{/if}
				<div class="flex gap-2">
					<input
						id="dash-join-code"
						name="code"
						type="text"
						required
						maxlength="10"
						value={codeInput}
						oninput={handleCodeInput}
						placeholder="CASTLE"
						class="w-full rounded-md border px-3 py-2 font-mono text-sm font-semibold tracking-widest uppercase"
						style="background-color: var(--bg-canvas); border-color: var(--border-subtle); color: var(--text-primary);"
					/>
					<button
						type="submit"
						class="bv-btn inline-flex shrink-0 items-center gap-1.5 rounded-md px-4 py-2 text-sm font-semibold text-[#FFFDF8] cursor-pointer"
						style="background-color: var(--accent-action);"
					>
						<KeyRound class="h-4 w-4" aria-hidden="true" />
						<span>Join</span>
					</button>
				</div>
			</form>

			<div class="mt-6 border-t pt-4" style="border-color: var(--border-subtle);">
				<div class="flex items-center justify-between gap-2">
					<h3 class="text-sm font-semibold" style="color: var(--text-primary);">Recent Classrooms</h3>
					<button
						type="button"
						onclick={onOpenHistory}
						class="bv-btn rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer"
						style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
					>
						See More
					</button>
				</div>

				{#if studentHistory.length > 0}
					<ul class="mt-3 space-y-2">
						{#each studentHistory.slice(0, 4) as item (item.classroomId)}
							<li>
								<a
									href={item.joinCode ? `/rooms/${item.joinCode}` : '#'}
									class="bv-btn flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm"
									style="background-color: var(--bg-canvas); border-color: var(--border-subtle);"
								>
									<div class="min-w-0">
										<p class="truncate font-medium" style="color: var(--text-primary);">{item.title}</p>
										<p class="truncate text-xs" style="color: var(--text-muted);">
											Coach {item.coachDisplayName}
										</p>
									</div>
									{#if item.joinCode}
										<span
											class="shrink-0 rounded-md border px-2 py-0.5 font-mono text-xs font-semibold"
											style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--accent-brand);"
										>
											{item.joinCode}
										</span>
									{/if}
								</a>
							</li>
						{/each}
					</ul>
				{:else}
					<p class="mt-3 text-xs" style="color: var(--text-muted);">
						Classrooms you join will appear here for quick return.
					</p>
				{/if}
			</div>
		{:else}
			<div class="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
				<a
					href="/host"
					class="bv-btn flex items-center justify-center gap-2 rounded-md px-3 py-2.5 text-sm font-semibold text-[#FFFDF8]"
					style="background-color: var(--accent-action);"
				>
					<Play class="h-4 w-4" aria-hidden="true" />
					<span>Host a New Room</span>
				</a>
				<a
					href="/prep"
					class="bv-btn flex items-center justify-center gap-2 rounded-md border px-3 py-2.5 text-sm font-medium"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
				>
					<PlusSquare class="h-4 w-4" aria-hidden="true" />
					<span>Prepare Classroom</span>
				</a>
			</div>

			<a
				href="/roster"
				class="bv-btn mt-2 flex items-center justify-center gap-2 rounded-md border px-3 py-2 text-sm font-medium"
				style="background-color: var(--bg-canvas); border-color: var(--border-subtle); color: var(--text-primary);"
			>
				<Users class="h-4 w-4" aria-hidden="true" />
				<span>Manage Students</span>
			</a>

			<div class="mt-5 border-t pt-4" style="border-color: var(--border-subtle);">
				<h3 class="text-sm font-semibold" style="color: var(--text-primary);">
					Prepared & Previous Classrooms
				</h3>

				{#if coachClassrooms.length > 0}
					<ul class="mt-3 space-y-2">
						{#each coachClassrooms.slice(0, 5) as room (room.id)}
							<li>
								<a
									href={`/host?classroom=${encodeURIComponent(room.id)}`}
									class="bv-btn flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm"
									style="background-color: var(--bg-canvas); border-color: var(--border-subtle);"
								>
									<div class="min-w-0">
										<p class="truncate font-medium" style="color: var(--text-primary);">{room.title}</p>
										<p class="text-xs capitalize" style="color: var(--text-muted);">
											{room.status} · {room.visibility.replace('_', ' ')}
										</p>
									</div>
									{#if room.joinCode}
										<span
											class="shrink-0 rounded-md border px-2 py-0.5 font-mono text-xs font-semibold"
											style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--accent-brand);"
										>
											{room.joinCode}
										</span>
									{/if}
								</a>
							</li>
						{/each}
					</ul>
				{:else}
					<p class="mt-3 text-xs" style="color: var(--text-muted);">
						Create a prepared lesson or host a room to see it listed here.
					</p>
				{/if}
			</div>
		{/if}
	</div>
</section>
