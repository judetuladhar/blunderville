<script lang="ts">
	import { MessageSquare, Send } from '@lucide/svelte';
	import type { LiveChatMessage } from '$lib/types/live';

	let {
		messages,
		canChat,
		frozen,
		roomEnded,
		onSendChat
	}: {
		messages: LiveChatMessage[];
		canChat: boolean;
		frozen: boolean;
		roomEnded: boolean;
		onSendChat: (text: string) => void;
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
	<div class="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide" style="color: var(--text-muted);">
		<MessageSquare class="h-3.5 w-3.5" aria-hidden="true" />
		<span>Room Chat</span>
	</div>

	<div
		class="max-h-40 min-h-20 space-y-1.5 overflow-y-auto rounded-md border p-2 text-xs"
		style="background-color: var(--bg-elevated); border-color: var(--border-subtle);"
	>
		{#if messages.length === 0}
			<p style="color: var(--text-muted);">No messages yet.</p>
		{:else}
			{#each messages as msg (msg.id)}
				<p class="break-words" style="color: var(--text-primary);">
					<strong style={msg.roleInRoom === 'coach' ? 'color: var(--accent-brand);' : ''}>
						{msg.displayName}:
					</strong>
					<span>{msg.text}</span>
				</p>
			{/each}
		{/if}
	</div>

	{#if roomEnded}
		<p class="text-[11px]" style="color: var(--text-muted);">Chat is closed (session ended).</p>
	{:else if frozen}
		<p class="text-[11px]" style="color: var(--text-muted);">Chat is disabled while frozen.</p>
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
