<script lang="ts">
	import type { DemoChapter, DemoParticipant } from '$lib/demo/demoLesson';

	interface Props {
		chapters: DemoChapter[];
		activeChapterId: string;
		participants: DemoParticipant[];
		globalFreeze: boolean;
		onSelectChapter: (chapter: DemoChapter) => void;
	}

	let { chapters, activeChapterId, participants, globalFreeze, onSelectChapter }: Props = $props();
</script>

<aside
	data-tour="room-left"
	class="flex min-w-0 flex-col gap-4 rounded-lg border p-4 shadow-sm"
	style="background-color: var(--bg-card); border-color: var(--border-subtle);"
>
	<div class="space-y-1.5">
		<h2 class="text-xs font-bold uppercase tracking-wide" style="color: var(--text-muted);">
			Lesson Chapters
		</h2>
		<div class="space-y-1">
			{#each chapters as chap (chap.id)}
				<button
					type="button"
					onclick={() => onSelectChapter(chap)}
					class="w-full rounded-md border px-2.5 py-1.5 text-left text-xs font-medium cursor-pointer"
					style={chap.id === activeChapterId
						? 'background-color: var(--accent-brand); border-color: var(--accent-brand); color: #FFFDF8;'
						: 'background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);'}
				>
					{chap.title}
				</button>
			{/each}
		</div>
	</div>

	<div class="space-y-1.5 border-t pt-3" style="border-color: var(--border-subtle);">
		<h2 class="text-xs font-bold uppercase tracking-wide" style="color: var(--text-muted);">
			Participants (Simulated)
		</h2>
		<ul class="space-y-1.5 text-xs">
			{#each participants as p (p.actorId)}
				<li
					class="flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle);"
				>
					<span class="flex items-center gap-2 font-medium" style="color: var(--text-primary);">
						<span
							class="h-2 w-2 rounded-full"
							style={p.roleInRoom !== 'coach' && globalFreeze
								? 'background-color: #d97706;'
								: 'background-color: var(--accent-action);'}
						></span>
						<span>{p.displayName}</span>
					</span>
					<span class="text-[10px] uppercase tracking-wide" style="color: var(--text-muted);">
						{p.roleInRoom}
					</span>
				</li>
			{/each}
		</ul>
	</div>

	<p
		class="border-t pt-3 text-[11px] leading-relaxed"
		style="border-color: var(--border-subtle); color: var(--text-muted);"
	>
		Local sandbox only. Changes made here stay in your browser and never modify any database.
	</p>
</aside>
