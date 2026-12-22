<script lang="ts">
	import { enhance } from '$app/forms';
	import { BookOpen, Play, PlusSquare, Trash2 } from '@lucide/svelte';
	import PageShellHeader from '$lib/components/layout/PageShellHeader.svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
</script>

<div class="min-h-screen px-4 py-6 sm:px-6">
	<PageShellHeader title="Prep Studio" subtitle="Prepare multi-chapter chess lessons" />

	<main class="mx-auto mt-6 grid max-w-5xl grid-cols-1 gap-6 lg:grid-cols-[340px_1fr]">
		<section
			class="h-fit rounded-lg border p-5 shadow-sm"
			style="background-color: var(--bg-card); border-color: var(--border-subtle);"
		>
			<div class="flex items-center gap-2">
				<PlusSquare class="h-5 w-5" style="color: var(--accent-action);" aria-hidden="true" />
				<h2 class="text-base font-semibold" style="color: var(--text-primary);">
					New Prepared Classroom
				</h2>
			</div>

			{#if form?.error}
				<p role="alert" class="mt-3 rounded-md border px-3 py-2 text-xs" style="background-color: var(--bg-elevated); border-color: var(--text-primary); color: var(--text-primary);">
					{form.error}
				</p>
			{/if}

			<form method="POST" action="?/create" use:enhance class="mt-4 space-y-3">
				<div>
					<label for="new-prep-title" class="block text-xs font-medium" style="color: var(--text-muted);">
						Classroom Title
					</label>
					<input
						id="new-prep-title"
						name="title"
						required
						maxlength="120"
						value={form?.title ?? ''}
						placeholder="Endgame Rook Activity"
						class="mt-1 w-full rounded-md border px-3 py-1.5 text-sm"
						style="background-color: var(--bg-canvas); border-color: var(--border-subtle); color: var(--text-primary);"
					/>
				</div>

				<div>
					<label for="new-prep-desc" class="block text-xs font-medium" style="color: var(--text-muted);">
						Description (optional)
					</label>
					<textarea
						id="new-prep-desc"
						name="description"
						rows="3"
						maxlength="500"
						placeholder="Lucena, Philidor, and 7th-rank motifs."
						class="mt-1 w-full rounded-md border px-3 py-1.5 text-sm"
						style="background-color: var(--bg-canvas); border-color: var(--border-subtle); color: var(--text-primary);"
					>{form?.description ?? ''}</textarea>
				</div>

				<button
					type="submit"
					class="bv-btn w-full rounded-md bg-[#185A3F] px-4 py-2 text-sm font-semibold text-[#FFFDF8] hover:bg-[#1F6E4E] cursor-pointer"
				>
					style="background-color: var(--accent-action);"
				>
					Create & Open Studio
				</button>
			</form>
		</section>

		<section
			class="rounded-lg border p-5 shadow-sm"
			style="background-color: var(--bg-card); border-color: var(--border-subtle);"
		>
			<div class="flex items-center gap-2">
				<BookOpen class="h-5 w-5" style="color: var(--accent-brand);" aria-hidden="true" />
				<h2 class="text-base font-semibold" style="color: var(--text-primary);">
					Your Classrooms ({data.classrooms.length})
				</h2>
			</div>

			{#if data.classrooms.length > 0}
				<ul class="mt-4 space-y-3">
					{#each data.classrooms as room (room.id)}
						<li
							class="flex flex-wrap items-center justify-between gap-3 rounded-md border p-3.5"
							style="background-color: var(--bg-canvas); border-color: var(--border-subtle);"
						>
							<div class="min-w-0 flex-1">
								<p class="truncate text-sm font-bold" style="color: var(--text-primary);">
									{room.title}
								</p>
								<p class="mt-0.5 text-xs" style="color: var(--text-muted);">
									{room.chapterCount} {room.chapterCount === 1 ? 'chapter' : 'chapters'} · {room.status}
									{#if room.joinCode}
										· <span class="font-mono font-semibold" style="color: var(--accent-brand);">{room.joinCode}</span>
									{/if}
								</p>
							</div>

							<div class="flex flex-wrap items-center gap-2">
								<a
									href={`/prep/${room.id}`}
									class="bv-btn rounded-md px-3 py-1.5 text-xs font-semibold text-[#FFFDF8]"
									style="background-color: var(--accent-action);"
								>
									Edit in Studio
								</a>
								<a
									href={`/host?classroom=${encodeURIComponent(room.id)}`}
									class="bv-btn inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-medium"
									style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
								>
									<Play class="h-3 w-3" aria-hidden="true" />
									<span>Host</span>
								</a>
								<form method="POST" action="?/delete" use:enhance>
									<input type="hidden" name="classroomId" value={room.id} />
									<button
										type="submit"
										aria-label={`Delete ${room.title}`}
										class="bv-btn rounded-md border p-1.5 cursor-pointer"
										style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-muted);"
									>
										<Trash2 class="h-3.5 w-3.5" aria-hidden="true" />
									</button>
								</form>
							</div>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="mt-4 text-sm" style="color: var(--text-muted);">
					No prepared classrooms yet. Create one to start building chapters.
				</p>
			{/if}
		</section>
	</main>
</div>
