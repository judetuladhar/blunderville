<script lang="ts">
	import { Play, RefreshCw } from '@lucide/svelte';
	import type { HostClassroomOption } from '$lib/server/host/service';
	import type { ClassroomVisibility } from '$lib/types/db';

	let {
		joinCode,
		rerolling,
		submitting,
		selectedClassroom,
		visibility,
		invitedCount,
		errorMessage,
		onReroll
	}: {
		joinCode: string;
		rerolling: boolean;
		submitting: boolean;
		selectedClassroom: HostClassroomOption | null;
		visibility: ClassroomVisibility;
		invitedCount: number;
		errorMessage: string | null;
		onReroll: () => void;
	} = $props();
</script>

<section
	class="flex flex-col justify-between gap-5 rounded-lg border p-5 shadow-sm"
	style="background-color: var(--bg-card); border-color: var(--border-subtle);"
>
	<div class="space-y-4">
		<h2 class="text-sm font-bold uppercase tracking-wide" style="color: var(--text-muted);">
			3. Join Code &amp; Launch
		</h2>

		<div
			class="rounded-md border p-4 text-center"
			style="background-color: var(--bg-elevated); border-color: var(--border-subtle);"
		>
			<p class="text-xs font-semibold uppercase tracking-wide" style="color: var(--text-muted);">
				6-Character Room Code
			</p>
			<p
				class="mt-1.5 font-mono text-3xl font-extrabold tracking-[0.22em]"
				style="color: var(--accent-brand);"
			>
				{joinCode}
			</p>
			<button
				type="button"
				onclick={onReroll}
				disabled={rerolling || submitting}
				class="bv-btn mt-3 inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
				style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
			>
				<RefreshCw class={`h-3.5 w-3.5 ${rerolling ? 'animate-spin' : ''}`} aria-hidden="true" />
				<span>{rerolling ? 'Rerolling...' : 'Reroll Code'}</span>
			</button>
		</div>

		<dl
			class="space-y-2 rounded-md border p-3.5 text-xs"
			style="background-color: var(--bg-elevated); border-color: var(--border-subtle);"
		>
			<div class="flex items-center justify-between gap-2">
				<dt style="color: var(--text-muted);">Source</dt>
				<dd class="truncate font-semibold" style="color: var(--text-primary);">
					{selectedClassroom ? `Re-hosting (${selectedClassroom.chapters.length} ch)` : 'New Blank Room'}
				</dd>
			</div>
			<div class="flex items-center justify-between gap-2">
				<dt style="color: var(--text-muted);">Visibility</dt>
				<dd class="font-semibold" style="color: var(--text-primary);">
					{visibility === 'public' ? 'Public (Any Code Holder)' : 'Invite Only'}
				</dd>
			</div>
			<div class="flex items-center justify-between gap-2">
				<dt style="color: var(--text-muted);">Direct Invites</dt>
				<dd class="font-semibold" style="color: var(--text-primary);">
					{invitedCount} student{invitedCount === 1 ? '' : 's'}
				</dd>
			</div>
		</dl>

		{#if errorMessage}
			<p
				role="alert"
				class="rounded-md border px-3 py-2 text-xs font-medium"
				style="background-color: rgba(200, 62, 59, 0.08); border-color: rgba(200, 62, 59, 0.35); color: #b91c1c;"
			>
				{errorMessage}
			</p>
		{/if}
	</div>

	<button
		type="submit"
		disabled={submitting || rerolling}
		class="bv-btn flex w-full items-center justify-center gap-2 rounded-md px-4 py-3 text-sm font-bold text-[#FFFDF8] shadow-sm cursor-pointer disabled:opacity-60"
		style="background-color: var(--accent-action);"
	>
		<Play class="h-4 w-4" aria-hidden="true" />
		<span>{submitting ? 'Launching Classroom...' : 'Host Classroom'}</span>
	</button>
</section>
