<script lang="ts">
	import { ChevronDown, ChevronRight, Hand, Snowflake, UserX } from '@lucide/svelte';
	import type { ClassroomSettings, StudentMoveVisibility } from '$lib/types/db';
	import type { LiveParticipant, ParticipantPermissionsOverride } from '$lib/types/live';

	let {
		participant,
		isSelf,
		isCoach,
		roomSettings,
		override,
		onRenameParticipant,
		onKickParticipant,
		onSetOverride
	}: {
		participant: LiveParticipant;
		isSelf: boolean;
		isCoach: boolean;
		roomSettings: ClassroomSettings;
		override?: ParticipantPermissionsOverride;
		onRenameParticipant: (targetActorId: string, name: string) => void;
		onKickParticipant: (targetActorId: string) => void;
		onSetOverride: (
			targetActorId: string,
			next: ParticipantPermissionsOverride | null,
			clearHand?: boolean
		) => void;
	} = $props();

	let expanded = $state(false);
	let renameDraft = $state('');

	$effect(() => {
		renameDraft = participant.displayName;
	});

	let effectiveMoveVis = $derived<StudentMoveVisibility>(
		override?.moveVisibility ?? roomSettings.studentMoveVisibility
	);
	let effectiveCanMove = $derived(override?.canMove ?? roomSettings.allowStudentMoves);
	let effectiveCanFreeEdit = $derived(override?.canFreeEdit ?? roomSettings.allowStudentFreeEdit);
	let effectiveCanAnnotate = $derived(override?.canAnnotate ?? roomSettings.allowStudentNotations);
	let effectiveCanEngine = $derived(override?.canUseEngine ?? roomSettings.allowEngineEval);
	let effectiveCanOpenings = $derived(override?.canUseOpeningsDb ?? roomSettings.allowOpeningsDb);
	let effectiveChatMuted = $derived(Boolean(override?.chatMuted));

	function submitRename(event: SubmitEvent): void {
		event.preventDefault();
		if (renameDraft.trim()) {
			onRenameParticipant(participant.actorId, renameDraft.trim());
		}
	}
</script>

<li
	class="rounded-md border px-2.5 py-2 text-xs"
	style="background-color: var(--bg-elevated); border-color: var(--border-subtle);"
>
	<div class="flex items-center justify-between gap-2">
		<div class="flex min-w-0 items-center gap-1.5">
			<span class="truncate font-semibold" style="color: var(--text-primary);">
				{participant.displayName}
			</span>
			{#if isSelf}
				<span style="color: var(--text-muted);">(you)</span>
			{/if}
			{#if participant.handRaised}
				<Hand class="h-3.5 w-3.5 shrink-0" style="color: var(--accent-brand);" aria-label="Hand raised" />
			{/if}
			{#if participant.frozen}
				<Snowflake class="h-3.5 w-3.5 shrink-0 text-blue-600" aria-label="Frozen" />
			{/if}
		</div>

		<div class="flex shrink-0 items-center gap-1">
			<span class="text-[10px] font-semibold uppercase" style="color: var(--text-muted);">
				{participant.roleInRoom}
			</span>
			{#if isCoach && participant.roleInRoom !== 'coach'}
				<button
					type="button"
					onclick={() => (expanded = !expanded)}
					aria-expanded={expanded}
					aria-label={`Manage locks for ${participant.displayName}`}
					class="rounded-md border p-1 cursor-pointer"
					style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-muted);"
				>
					{#if expanded}
						<ChevronDown class="h-3 w-3" aria-hidden="true" />
					{:else}
						<ChevronRight class="h-3 w-3" aria-hidden="true" />
					{/if}
				</button>
			{/if}
		</div>
	</div>

	{#if expanded && isCoach && participant.roleInRoom !== 'coach'}
		<div class="mt-2 space-y-2 border-t pt-2" style="border-color: var(--border-subtle);">
			<form onsubmit={submitRename} class="flex gap-1">
				<input
					type="text"
					bind:value={renameDraft}
					maxlength="32"
					aria-label={`Rename ${participant.displayName}`}
					class="min-w-0 flex-1 rounded-md border px-2 py-1 text-[11px]"
					style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
				/>
				<button
					type="submit"
					class="bv-btn rounded-md border px-2 py-1 text-[11px] font-semibold cursor-pointer"
					style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
				>
					Rename
				</button>
			</form>

			<div class="flex flex-wrap gap-1">
				<button
					type="button"
					onclick={() => onSetOverride(participant.actorId, { frozen: !override?.frozen })}
					class="rounded-md border px-2 py-0.5 text-[11px] font-medium cursor-pointer"
					style={override?.frozen
						? 'background-color: var(--accent-brand); border-color: var(--accent-brand); color: #FFFDF8;'
						: 'background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);'}
				>
					{override?.frozen ? 'Unfreeze' : 'Freeze'}
				</button>
				<button
					type="button"
					onclick={() => onSetOverride(participant.actorId, { canMove: !effectiveCanMove })}
					class="rounded-md border px-2 py-0.5 text-[11px] font-medium cursor-pointer"
					style={effectiveCanMove
						? 'background-color: var(--accent-action); border-color: var(--accent-action); color: #FFFDF8;'
						: 'background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-muted);'}
				>
					Movement
				</button>
				<button
					type="button"
					onclick={() => onSetOverride(participant.actorId, { canFreeEdit: !effectiveCanFreeEdit })}
					class="rounded-md border px-2 py-0.5 text-[11px] font-medium cursor-pointer"
					style={effectiveCanFreeEdit
						? 'background-color: var(--accent-action); border-color: var(--accent-action); color: #FFFDF8;'
						: 'background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-muted);'}
				>
					Free Move
				</button>
				<button
					type="button"
					onclick={() => onSetOverride(participant.actorId, { canAnnotate: !effectiveCanAnnotate })}
					class="rounded-md border px-2 py-0.5 text-[11px] font-medium cursor-pointer"
					style={effectiveCanAnnotate
						? 'background-color: var(--accent-action); border-color: var(--accent-action); color: #FFFDF8;'
						: 'background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-muted);'}
				>
					Annotation
				</button>
				<button
					type="button"
					onclick={() => onSetOverride(participant.actorId, { canUseEngine: !effectiveCanEngine })}
					class="rounded-md border px-2 py-0.5 text-[11px] font-medium cursor-pointer"
					style={effectiveCanEngine
						? 'background-color: var(--accent-action); border-color: var(--accent-action); color: #FFFDF8;'
						: 'background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-muted);'}
				>
					Engine
				</button>
				<button
					type="button"
					onclick={() => onSetOverride(participant.actorId, { canUseOpeningsDb: !effectiveCanOpenings })}
					class="rounded-md border px-2 py-0.5 text-[11px] font-medium cursor-pointer"
					style={effectiveCanOpenings
						? 'background-color: var(--accent-action); border-color: var(--accent-action); color: #FFFDF8;'
						: 'background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-muted);'}
				>
					Database
				</button>
				<button
					type="button"
					onclick={() => onSetOverride(participant.actorId, { chatMuted: !effectiveChatMuted })}
					class="rounded-md border px-2 py-0.5 text-[11px] font-medium cursor-pointer"
					style={effectiveChatMuted
						? 'background-color: rgba(200, 62, 59, 0.12); border-color: rgba(200, 62, 59, 0.35); color: #b91c1c;'
						: 'background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);'}
				>
					{effectiveChatMuted ? 'Unmute Chat' : 'Mute Chat'}
				</button>
			</div>

			<div class="flex items-center justify-between gap-2">
				<label class="flex items-center gap-1 text-[11px]" style="color: var(--text-muted);">
					<span>Notation:</span>
					<select
						value={effectiveMoveVis}
						onchange={(e) =>
							onSetOverride(participant.actorId, {
								moveVisibility: e.currentTarget.value as StudentMoveVisibility
							})}
						class="rounded-md border px-1.5 py-0.5 text-[11px]"
						style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
					>
						<option value="played_only">Played Only</option>
						<option value="full">Full</option>
						<option value="hidden">Hidden</option>
					</select>
				</label>

				{#if participant.handRaised}
					<button
						type="button"
						onclick={() => onSetOverride(participant.actorId, {}, true)}
						class="rounded-md border px-2 py-0.5 text-[11px] font-medium cursor-pointer"
						style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
					>
						Lower Hand
					</button>
				{/if}

				<button
					type="button"
					onclick={() => onKickParticipant(participant.actorId)}
					class="ml-auto inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold cursor-pointer"
					style="background-color: rgba(200, 62, 59, 0.12); border-color: rgba(200, 62, 59, 0.35); color: #b91c1c;"
				>
					<UserX class="h-3 w-3" aria-hidden="true" />
					<span>Kick</span>
				</button>
			</div>
		</div>
	{/if}
</li>
