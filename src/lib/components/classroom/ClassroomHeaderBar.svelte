<script lang="ts">
	import {
		ArrowLeft,
		Check,
		Copy,
		Eye,
		Hand,
		Lock,
		LockOpen,
		Play,
		Radio,
		RefreshCw,
		Snowflake,
		Square
	} from '@lucide/svelte';
	import PreferencesPopover from '$lib/components/ui/PreferencesPopover.svelte';
	import ThemeToggle from '$lib/components/ui/ThemeToggle.svelte';
	import TourHelpButton from '$lib/components/ui/TourHelpButton.svelte';
	import type { SocketStatus } from '$lib/live/classroomSocket.svelte';
	import type { ClassroomStatus } from '$lib/types/db';

	let {
		title,
		joinCode,
		status,
		globalFreeze,
		roomLocked,
		isCoach,
		isAuthenticated,
		socketStatus,
		latencyMs,
		followCoach,
		handRaised,
		cloning,
		clonedStudyId,
		onToggleFollowCoach,
		onToggleRaiseHand,
		onCloneToStudies,
		onSyncEveryone,
		onSyncAndFreeze,
		onToggleRoomLock,
		onEndSession,
		onReopenSession
	}: {
		title: string;
		joinCode: string;
		status: ClassroomStatus;
		globalFreeze: boolean;
		roomLocked: boolean;
		isCoach: boolean;
		isAuthenticated: boolean;
		socketStatus: SocketStatus;
		latencyMs: number | null;
		followCoach: boolean;
		handRaised: boolean;
		cloning: boolean;
		clonedStudyId: string | null;
		onToggleFollowCoach: () => void;
		onToggleRaiseHand: () => void;
		onCloneToStudies: () => void;
		onSyncEveryone: () => void;
		onSyncAndFreeze: (freeze: boolean) => void;
		onToggleRoomLock: () => void;
		onEndSession: () => void;
		onReopenSession: () => void;
	} = $props();

	let copied = $state(false);

	async function copyCode(): Promise<void> {
		try {
			await navigator.clipboard.writeText(joinCode);
			copied = true;
			setTimeout(() => (copied = false), 1500);
		} catch {
			// Clipboard unavailable
		}
	}
</script>

<header
	data-tour="room-header"
	class="rounded-lg border px-4 py-3 shadow-sm"
	style="background-color: var(--bg-card); border-color: var(--border-subtle);"
>
	<div class="flex flex-wrap items-center justify-between gap-3">
		<div class="flex min-w-0 items-center gap-3">
			<a
				href={isAuthenticated ? '/dashboard' : '/'}
				class="bv-btn inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium"
				style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
			>
				<ArrowLeft class="h-3.5 w-3.5" aria-hidden="true" />
				<span>{isAuthenticated ? 'Dashboard' : 'Home'}</span>
			</a>

			<div class="min-w-0">
				<div class="flex flex-wrap items-center gap-2">
					<h1 class="truncate text-base font-bold sm:text-lg" style="color: var(--text-primary);">
						{title}
					</h1>
					<span class="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide" style="color: var(--text-muted);">
						<span
							class="h-2 w-2 rounded-full"
							style={status === 'live'
								? globalFreeze
									? 'background-color: #d97706;'
									: 'background-color: var(--accent-action);'
								: 'background-color: var(--text-muted);'}
						></span>
						<span>{status === 'live' ? (globalFreeze ? 'FROZEN' : 'LIVE') : 'ENDED'}</span>
					</span>
					{#if status === 'live' && roomLocked}
						<span class="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide" style="color: var(--text-muted);">
							<span class="h-2 w-2 rounded-full" style="background-color: #b91c1c;"></span>
							<span>LOCKED</span>
						</span>
					{/if}
				</div>

				<div class="mt-0.5 flex flex-wrap items-center gap-2 text-xs" style="color: var(--text-muted);">
					<button
						type="button"
						onclick={copyCode}
						class="inline-flex items-center gap-1 font-mono font-bold tracking-wider cursor-pointer"
						style="color: var(--accent-brand);"
					>
						<span>{joinCode}</span>
						{#if copied}
							<Check class="h-3 w-3" aria-hidden="true" />
						{:else}
							<Copy class="h-3 w-3" aria-hidden="true" />
						{/if}
					</button>
					<span>|</span>
					<span class="inline-flex items-center gap-1 capitalize">
						<Radio class="h-3 w-3" aria-hidden="true" />
						<span>{socketStatus.replaceAll('_', ' ')}</span>
						{#if latencyMs !== null}
							<span class="font-mono">({latencyMs}ms)</span>
						{/if}
					</span>
				</div>
			</div>
		</div>

		<div class="flex flex-wrap items-center gap-2">
			{#if isCoach}
				{#if status === 'live'}
					<button
						type="button"
						onclick={onSyncEveryone}
						class="bv-btn inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
						style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
					>
						<RefreshCw class="h-3.5 w-3.5" aria-hidden="true" />
						<span>Sync</span>
					</button>
					<button
						type="button"
						onclick={() => onSyncAndFreeze(!globalFreeze)}
						aria-pressed={globalFreeze}
						class="bv-btn inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
						style={globalFreeze
							? 'background-color: var(--accent-brand); border-color: var(--accent-brand); color: #FFFDF8;'
							: 'background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);'}
					>
						<Snowflake class="h-3.5 w-3.5" aria-hidden="true" />
						<span>{globalFreeze ? 'Unfreeze' : 'Sync & Freeze'}</span>
					</button>
					<button
						type="button"
						onclick={onToggleRoomLock}
						aria-pressed={roomLocked}
						class="bv-btn inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
						style={roomLocked
							? 'background-color: #b91c1c; border-color: #b91c1c; color: #FFFDF8;'
							: 'background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);'}
					>
						{#if roomLocked}
							<LockOpen class="h-3.5 w-3.5" aria-hidden="true" />
							<span>Unlock Room</span>
						{:else}
							<Lock class="h-3.5 w-3.5" aria-hidden="true" />
							<span>Lock Room</span>
						{/if}
					</button>
					<button
						type="button"
						onclick={onEndSession}
						class="bv-btn inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
						style="background-color: rgba(200, 62, 59, 0.12); border-color: rgba(200, 62, 59, 0.35); color: #b91c1c;"
					>
						<Square class="h-3.5 w-3.5" aria-hidden="true" />
						<span>End Session</span>
					</button>
				{:else}
					<button
						type="button"
						onclick={onReopenSession}
						class="bv-btn inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold text-[#FFFDF8] cursor-pointer"
						style="background-color: var(--accent-action);"
					>
						<Play class="h-3.5 w-3.5" aria-hidden="true" />
						<span>Reopen Live</span>
					</button>
				{/if}
			{:else}
				{#if status === 'live'}
					<button
						type="button"
						onclick={onToggleFollowCoach}
						aria-pressed={followCoach}
						class="bv-btn inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
						style={followCoach
							? 'background-color: var(--accent-action); border-color: var(--accent-action); color: #FFFDF8;'
							: 'background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);'}
					>
						<Eye class="h-3.5 w-3.5" aria-hidden="true" />
						<span>{followCoach ? 'Following Coach' : 'Detached (Follow)'}</span>
					</button>
					<button
						type="button"
						onclick={onToggleRaiseHand}
						aria-pressed={handRaised}
						class="bv-btn inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
						style={handRaised
							? 'background-color: var(--accent-brand); border-color: var(--accent-brand); color: #FFFDF8;'
							: 'background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);'}
					>
						<Hand class="h-3.5 w-3.5" aria-hidden="true" />
						<span>{handRaised ? 'Hand Raised' : 'Raise Hand'}</span>
					</button>
				{/if}
				{#if isAuthenticated}
					<button
						type="button"
						disabled={cloning}
						onclick={onCloneToStudies}
						class={status === 'ended' && !clonedStudyId
							? 'bv-btn inline-flex items-center gap-1.5 rounded-md bg-[#185A3F] px-3 py-1.5 text-xs font-semibold text-[#FFFDF8] hover:bg-[#1F6E4E] cursor-pointer disabled:opacity-60'
							: 'bv-btn inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-60'}
						style={status === 'ended' && !clonedStudyId
							? undefined
							: 'background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);'}
					>
						{#if clonedStudyId}
							<Check class="h-3.5 w-3.5" style="color: var(--accent-action);" aria-hidden="true" />
							<span>Saved</span>
						{:else}
							<span>{cloning ? 'Saving...' : 'Save Copy to Collections'}</span>
						{/if}
					</button>
					{#if clonedStudyId}
						<a
							href={`/analysis?study=${clonedStudyId}`}
							class="bv-btn inline-flex items-center gap-1 rounded-md bg-[#185A3F] px-2.5 py-1.5 text-xs font-semibold text-[#FFFDF8] hover:bg-[#1F6E4E]"
						>
							<span>Open in Analysis</span>
						</a>
						<a
							href="/collections"
							class="bv-btn inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-semibold"
							style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
						>
							<span>Collections</span>
						</a>
					{/if}
				{/if}
			{/if}

			<TourHelpButton />
			<PreferencesPopover />
			<ThemeToggle />
		</div>
	</div>
</header>
