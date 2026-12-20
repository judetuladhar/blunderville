<script lang="ts">
	import { BookOpen, FolderOpen, Plus, Users } from '@lucide/svelte';
	import CollectionPickerModal from '$lib/components/studies/CollectionPickerModal.svelte';
	import type { ClassroomSettings } from '$lib/types/db';
	import type {
		LiveChapterProjection,
		LiveChatMessage,
		LiveParticipant,
		ParticipantPermissionsOverride
	} from '$lib/types/live';
	import ClassroomChatBox from './ClassroomChatBox.svelte';
	import ParticipantLockRow from './ParticipantLockRow.svelte';

	let {
		chapters,
		activeChapterId,
		participants,
		selfActorId,
		isCoach,
		canChat,
		frozen,
		roomEnded,
		roomSettings,
		studentOverrides,
		kickedParticipants = [],
		chat,
		onSelectChapter,
		onAddChapter,
		onRenameParticipant,
		onKickParticipant,
		onUnkickParticipant,
		onSetOverride,
		onSendChat,
		onToggleChatMute,
		onDeleteMessage
	}: {
		chapters: LiveChapterProjection[];
		activeChapterId: string;
		participants: LiveParticipant[];
		selfActorId: string;
		isCoach: boolean;
		canChat: boolean;
		frozen: boolean;
		roomEnded: boolean;
		roomSettings: ClassroomSettings;
		studentOverrides?: Record<string, ParticipantPermissionsOverride>;
		kickedParticipants?: Array<{ actorId: string; displayName: string }>;
		chat: LiveChatMessage[];
		onSelectChapter: (chapterId: string) => void;
		onAddChapter: (title: string, mode: 'blank' | 'fen' | 'pgn', payload?: string) => void;
		onRenameParticipant: (targetActorId: string, name: string) => void;
		onKickParticipant: (targetActorId: string) => void;
		onUnkickParticipant: (targetActorId: string) => void;
		onSetOverride: (
			targetActorId: string,
			next: ParticipantPermissionsOverride | null,
			clearHand?: boolean
		) => void;
		onSendChat: (text: string) => void;
		onToggleChatMute: () => void;
		onDeleteMessage: (messageId: string) => void;
	} = $props();

	let addOpen = $state(false);
	let pickerOpen = $state(false);
	let newTitle = $state('');
	let newMode = $state<'blank' | 'fen' | 'pgn'>('blank');
	let newPayload = $state('');

	function submitAddChapter(event: SubmitEvent): void {
		event.preventDefault();
		const fallbackTitle = `Chapter ${chapters.length + 1}`;
		onAddChapter(newTitle.trim() || fallbackTitle, newMode, newPayload.trim() || undefined);
		newTitle = '';
		newPayload = '';
		newMode = 'blank';
		addOpen = false;
	}
</script>

<aside
	data-tour="room-left"
	class="flex min-w-0 flex-col gap-4 rounded-lg border p-4 shadow-sm"
	style="background-color: var(--bg-card); border-color: var(--border-subtle);"
>
	<div class="space-y-2">
		<div class="flex items-center justify-between gap-2">
			<div class="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide" style="color: var(--text-muted);">
				<BookOpen class="h-3.5 w-3.5" aria-hidden="true" />
				<span>Chapters ({chapters.length})</span>
			</div>
			{#if isCoach && !roomEnded}
				<div class="flex items-center gap-1">
					<button
						type="button"
						onclick={() => (pickerOpen = true)}
						title="Import from Collections"
						class="bv-btn inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium cursor-pointer"
						style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--accent-brand);"
					>
						<FolderOpen class="h-3 w-3" aria-hidden="true" />
						<span>Collections</span>
					</button>
					<button
						type="button"
						onclick={() => (addOpen = !addOpen)}
						class="bv-btn inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold cursor-pointer"
						style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
					>
						<Plus class="h-3 w-3" aria-hidden="true" />
						<span>Add</span>
					</button>
				</div>
			{/if}
		</div>

		{#if addOpen && isCoach && !roomEnded}
			<form
				onsubmit={submitAddChapter}
				class="space-y-2 rounded-md border p-2.5 text-xs"
				style="background-color: var(--bg-elevated); border-color: var(--border-subtle);"
			>
				<input
					type="text"
					bind:value={newTitle}
					placeholder={`Chapter ${chapters.length + 1}`}
					aria-label="New chapter title"
					class="w-full rounded-md border px-2 py-1 text-xs"
					style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
				/>
				<div class="grid grid-cols-3 gap-1">
					{#each [['blank', 'Blank'], ['fen', 'FEN'], ['pgn', 'PGN']] as [modeKey, label] (modeKey)}
						<button
							type="button"
							onclick={() => (newMode = modeKey as 'blank' | 'fen' | 'pgn')}
							class="rounded-md border px-2 py-1 text-[11px] font-medium cursor-pointer"
							style={newMode === modeKey
								? 'background-color: var(--accent-brand); border-color: var(--accent-brand); color: #FFFDF8;'
								: 'background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-muted);'}
						>
							{label}
						</button>
					{/each}
				</div>
				{#if newMode !== 'blank'}
					<textarea
						rows="2"
						bind:value={newPayload}
						placeholder={newMode === 'fen' ? 'Paste FEN...' : 'Paste PGN...'}
						class="w-full resize-none rounded-md border px-2 py-1 font-mono text-[11px]"
						style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
					></textarea>
				{/if}
				<button
					type="submit"
					class="bv-btn w-full rounded-md px-2.5 py-1 text-xs font-semibold text-[#FFFDF8] cursor-pointer"
					style="background-color: var(--accent-action);"
				>
					Create Chapter
				</button>
			</form>
		{/if}

		<div class="max-h-40 space-y-1 overflow-y-auto">
			{#each chapters as chapter, idx (chapter.id)}
				{@const isActive = chapter.id === activeChapterId}
				<button
					type="button"
					onclick={() => onSelectChapter(chapter.id)}
					class="flex w-full items-center gap-2 rounded-md border px-2.5 py-1.5 text-left text-xs font-medium cursor-pointer"
					style={isActive
						? 'background-color: var(--accent-action); border-color: var(--accent-action); color: #FFFDF8;'
						: 'background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);'}
				>
					<span class="shrink-0 font-mono text-[11px] opacity-80">{idx + 1}.</span>
					<span class="truncate">{chapter.title}</span>
				</button>
			{/each}
		</div>
	</div>

	<div class="space-y-2 border-t pt-3" style="border-color: var(--border-subtle);">
		<div class="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide" style="color: var(--text-muted);">
			<Users class="h-3.5 w-3.5" aria-hidden="true" />
			<span>Participants ({participants.length})</span>
		</div>

		{#if participants.length === 0}
			<p class="text-xs" style="color: var(--text-muted);">
				Waiting for live socket presence...
			</p>
		{:else}
			<ul class="max-h-52 space-y-1.5 overflow-y-auto">
				{#each participants as participant (participant.actorId)}
					<ParticipantLockRow
						{participant}
						isSelf={participant.actorId === selfActorId}
						{isCoach}
						{roomSettings}
						override={studentOverrides?.[participant.actorId]}
						{onRenameParticipant}
						{onKickParticipant}
						{onSetOverride}
					/>
				{/each}
			</ul>
		{/if}

		{#if isCoach && kickedParticipants.length > 0}
			<div class="space-y-1 border-t pt-2" style="border-color: var(--border-subtle);">
				<span class="text-[10px] font-bold uppercase tracking-wide" style="color: var(--text-muted);">
					Removed ({kickedParticipants.length})
				</span>
				{#each kickedParticipants as removed (removed.actorId)}
					<div
						class="flex items-center justify-between gap-2 rounded-md border px-2 py-1 text-[11px]"
						style="background-color: var(--bg-elevated); border-color: var(--border-subtle);"
					>
						<span class="truncate" style="color: var(--text-primary);">{removed.displayName}</span>
						<button
							type="button"
							onclick={() => onUnkickParticipant(removed.actorId)}
							class="shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-semibold cursor-pointer"
							style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--accent-action);"
						>
							Allow Back
						</button>
					</div>
				{/each}
			</div>
		{/if}
	</div>

	<ClassroomChatBox
		messages={chat}
		{canChat}
		{frozen}
		chatMuted={roomSettings.chatMuted}
		{isCoach}
		{roomEnded}
		{onSendChat}
		{onToggleChatMute}
		{onDeleteMessage}
	/>
</aside>

<CollectionPickerModal
	open={pickerOpen}
	onClose={() => (pickerOpen = false)}
	onImportChapter={(title, pgn) => onAddChapter(title, 'pgn', pgn)}
/>
