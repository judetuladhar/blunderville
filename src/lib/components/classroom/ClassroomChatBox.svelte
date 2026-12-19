<script lang="ts">
	import { MessageSquare, Send, Trash2, VolumeX } from '@lucide/svelte';
	import type { LiveChatMessage } from '$lib/types/live';

	let {
		messages,
		canChat,
		frozen,
		chatMuted,
		isCoach,
		roomEnded,
		onSendChat,
		onToggleChatMute,
		onDeleteMessage
	}: {
		messages: LiveChatMessage[];
		canChat: boolean;
		frozen: boolean;
		chatMuted: boolean;
		isCoach: boolean;
		roomEnded: boolean;
		onSendChat: (text: string) => void;
		onToggleChatMute: () => void;
		onDeleteMessage: (messageId: string) => void;
	} = $props();

	let draft = $state('');

	function handleSubmit(event: SubmitEvent): void {
		event.preventDefault();
		const text = draft.trim();
		if (!text || !canChat || roomEnded) return;
		onSendChat(text);
		draft = '';
	}
</script>

<div class="flex flex-col gap-2 border-t pt-3" style="border-color: var(--border-subtle);">
	<div class="flex items-center justify-between gap-2">
		<div class="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide" style="color: var(--text-muted);">
			<MessageSquare class="h-3.5 w-3.5" aria-hidden="true" />
			<span>Room Chat</span>
		</div>
		{#if isCoach && !roomEnded}
			<button
				type="button"
				onclick={onToggleChatMute}
				aria-pressed={chatMuted}
				class="bv-btn inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium cursor-pointer"
				style={chatMuted
					? 'background-color: var(--accent-brand); border-color: var(--accent-brand); color: #FFFDF8;'
					: 'background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-muted);'}
			>
				<VolumeX class="h-3 w-3" aria-hidden="true" />
				<span>{chatMuted ? 'Unmute All' : 'Mute All'}</span>
			</button>
		{/if}
	</div>

	<div
		class="max-h-40 min-h-20 space-y-1.5 overflow-y-auto rounded-md border p-2 text-xs"
		style="background-color: var(--bg-elevated); border-color: var(--border-subtle);"
	>
		{#if messages.length === 0}
			<p style="color: var(--text-muted);">No messages yet.</p>
		{:else}
			{#each messages as msg (msg.id)}
				<div class="flex items-start justify-between gap-1.5">
					<p class="min-w-0 flex-1 break-words" style="color: var(--text-primary);">
						<strong style={msg.roleInRoom === 'coach' ? 'color: var(--accent-brand);' : ''}>
							{msg.displayName}:
						</strong>
						<span>{msg.text}</span>
					</p>
					{#if isCoach && !roomEnded}
						<button
							type="button"
							onclick={() => onDeleteMessage(msg.id)}
							aria-label={`Delete message from ${msg.displayName}`}
							class="shrink-0 rounded p-0.5 opacity-60 hover:opacity-100 cursor-pointer"
							style="color: var(--text-muted);"
						>
							<Trash2 class="h-3 w-3" aria-hidden="true" />
						</button>
					{/if}
				</div>
			{/each}
		{/if}
	</div>

	{#if roomEnded}
		<p class="text-[11px]" style="color: var(--text-muted);">Chat is closed (session ended).</p>
	{:else if frozen}
		<p class="text-[11px]" style="color: var(--text-muted);">Chat is disabled while frozen.</p>
	{:else if !canChat}
		<p class="text-[11px]" style="color: var(--text-muted);">Chat is muted by the coach.</p>
	{:else}
		<form onsubmit={handleSubmit} class="flex gap-1.5">
			<input
				type="text"
				bind:value={draft}
				maxlength="500"
				placeholder="Send a message..."
				aria-label="Room chat message"
				class="min-w-0 flex-1 rounded-md border px-2.5 py-1.5 text-xs"
				style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
			/>
			<button
				type="submit"
				disabled={!canChat || !draft.trim()}
				aria-label="Send chat message"
				class="bv-btn inline-flex items-center justify-center rounded-md px-2.5 py-1.5 text-xs font-semibold text-[#FFFDF8] cursor-pointer disabled:opacity-50"
				style="background-color: var(--accent-action);"
			>
				<Send class="h-3.5 w-3.5" aria-hidden="true" />
			</button>
		</form>
	{/if}
</div>
