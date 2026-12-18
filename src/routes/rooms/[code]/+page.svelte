<script lang="ts">
	import { ArrowLeft } from '@lucide/svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<div class="min-h-screen p-6">
	<div class="mx-auto max-w-3xl">
		<a
			href={data.actor.kind === 'user' ? '/dashboard' : '/'}
			class="bv-btn inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm font-medium"
			style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
		>
			<ArrowLeft class="h-4 w-4" aria-hidden="true" />
			<span>{data.actor.kind === 'user' ? 'Back to Dashboard' : 'Back to Home'}</span>
		</a>

		<section
			class="mt-6 rounded-lg border p-6 shadow-sm"
			style="background-color: var(--bg-card); border-color: var(--border-subtle);"
		>
			<div class="flex flex-wrap items-center justify-between gap-3">
				<div>
					<h1 class="text-2xl font-bold" style="color: var(--text-primary);">
						{data.room.title}
					</h1>
					{#if data.room.description}
						<p class="mt-1 text-sm" style="color: var(--text-muted);">
							{data.room.description}
						</p>
					{/if}
				</div>

				<span
					class="rounded-md border px-3 py-1 font-mono text-sm font-semibold tracking-widest"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--accent-brand);"
				>
					{data.room.joinCode}
				</span>
			</div>

			<div
				class="mt-6 rounded-md border p-4 text-sm"
				style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
			>
				Joined as <strong>{data.actor.displayName}</strong>
				({data.actor.kind === 'guest' ? 'Guest' : data.actor.isCoach ? 'Coach' : 'Student'}).
				Real-time WebSocket room sync arrives in Milestone 1.6 and Stage 2.
			</div>
		</section>
	</div>
</div>
