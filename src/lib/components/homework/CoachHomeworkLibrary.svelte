<script lang="ts">
	import { enhance } from '$app/forms';
	import { BookOpen, Pencil, Plus, Search, Send, Trash2, X } from '@lucide/svelte';
	import type { CoachLibraryItem, HomeworkLinkedStudent } from '$lib/types/homework';
	import { sanitizeHomeworkHref } from '$lib/utils/links';

	let {
		items,
		linkedStudents,
		libraryError = null,
		libraryMessage = null
	}: {
		items: CoachLibraryItem[];
		linkedStudents: HomeworkLinkedStudent[];
		libraryError?: string | null;
		libraryMessage?: string | null;
	} = $props();

	let search = $state('');
	let addOpen = $state(false);
	let editingId = $state<string | null>(null);
	let assignItemId = $state<string | null>(null);

	let filtered = $derived.by(() => {
		const q = search.trim().toLowerCase();
		if (!q) return items;
		return items.filter(
			(it) => it.title.toLowerCase().includes(q) || it.notes.toLowerCase().includes(q)
		);
	});
</script>

<aside
	class="space-y-3 rounded-lg border p-4 shadow-sm"
	style="background-color: var(--bg-card); border-color: var(--border-subtle);"
>
	<div class="flex items-center justify-between gap-2">
		<div class="flex items-center gap-2">
			<BookOpen class="h-4 w-4" style="color: var(--accent-brand);" aria-hidden="true" />
			<h2 class="text-sm font-bold" style="color: var(--text-primary);">
				Reusable Library ({items.length})
			</h2>
		</div>
		<button
			type="button"
			onclick={() => (addOpen = !addOpen)}
			class="bv-btn inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold text-[#FFFDF8] cursor-pointer"
			style="background-color: var(--accent-action);"
		>
			<Plus class="h-3.5 w-3.5" aria-hidden="true" />
			<span>Add Link</span>
		</button>
	</div>

	{#if libraryError}
		<p role="alert" class="text-xs font-medium text-red-700">{libraryError}</p>
	{:else if libraryMessage}
		<p class="text-xs font-medium" style="color: var(--accent-action);">{libraryMessage}</p>
	{/if}

	{#if addOpen}
		<form
			method="POST"
			action="?/createLibraryItem"
			use:enhance={() => {
				return async ({ result, update }) => {
					if (result.type === 'success') addOpen = false;
					await update();
				};
			}}
			class="space-y-2 rounded-md border p-3 text-xs"
			style="background-color: var(--bg-elevated); border-color: var(--border-subtle);"
		>
			<input
				name="title"
				type="text"
				required
				placeholder="Resource title (e.g. Lucena Position)"
				class="w-full rounded-md border px-2.5 py-1.5"
				style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
			/>
			<input
				name="url"
				type="text"
				required
				placeholder="https://lichess.org/study/... or /analysis?study=..."
				class="w-full rounded-md border px-2.5 py-1.5"
				style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
			/>
			<input
				name="notes"
				type="text"
				placeholder="Optional category or notes..."
				class="w-full rounded-md border px-2.5 py-1.5"
				style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
			/>
			<div class="flex justify-end gap-1.5">
				<button type="button" onclick={() => (addOpen = false)} class="rounded-md border px-2.5 py-1 cursor-pointer" style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-muted);">
					Cancel
				</button>
				<button type="submit" class="bv-btn rounded-md px-3 py-1 font-semibold text-[#FFFDF8] cursor-pointer" style="background-color: var(--accent-action);">
					Save
				</button>
			</div>
		</form>
	{/if}

	<div class="relative">
		<Search class="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2" style="color: var(--text-muted);" aria-hidden="true" />
		<input
			type="search"
			bind:value={search}
			placeholder="Filter library..."
			aria-label="Filter homework library"
			class="w-full rounded-md border py-1.5 pl-8 pr-2.5 text-xs"
			style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
		/>
	</div>

	{#if filtered.length === 0}
		<p class="py-3 text-xs" style="color: var(--text-muted);">No saved library resources yet.</p>
	{:else}
		<ul class="max-h-[460px] space-y-2 overflow-y-auto pr-0.5">
			{#each filtered as item (item.id)}
				{@const safe = sanitizeHomeworkHref(item.url)}
				<li class="space-y-2 rounded-md border p-3 text-xs" style="background-color: var(--bg-elevated); border-color: var(--border-subtle);">
					{#if editingId === item.id}
						<form method="POST" action="?/updateLibraryItem" use:enhance={() => async ({ result, update }) => { if (result.type === 'success') editingId = null; await update(); }} class="space-y-2">
							<input type="hidden" name="itemId" value={item.id} />
							<input name="title" type="text" required value={item.title} class="w-full rounded-md border px-2 py-1" style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);" />
							<input name="url" type="text" required value={item.url} class="w-full rounded-md border px-2 py-1" style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);" />
							<input name="notes" type="text" value={item.notes} placeholder="Notes" class="w-full rounded-md border px-2 py-1" style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);" />
							<div class="flex justify-end gap-1">
								<button type="button" onclick={() => (editingId = null)} class="rounded-md border px-2 py-0.5 cursor-pointer" style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-muted);">Cancel</button>
								<button type="submit" class="rounded-md px-2.5 py-0.5 font-semibold text-[#FFFDF8] cursor-pointer" style="background-color: var(--accent-action);">Save</button>
							</div>
						</form>
					{:else}
						<div class="flex items-start justify-between gap-2">
							<div class="min-w-0">
								{#if safe}
									<a href={safe.href} target={safe.external ? '_blank' : undefined} rel={safe.external ? 'noopener noreferrer' : undefined} class="font-bold hover:underline" style="color: var(--text-primary);">
										{item.title}
									</a>
								{:else}
									<span class="font-bold" style="color: var(--text-primary);">{item.title}</span>
								{/if}
								{#if item.notes}
									<p class="mt-0.5 text-[11px]" style="color: var(--text-muted);">{item.notes}</p>
								{/if}
							</div>
							<div class="flex shrink-0 items-center gap-1">
								<button type="button" onclick={() => (editingId = item.id)} aria-label={`Edit ${item.title}`} class="rounded p-1 cursor-pointer" style="color: var(--text-muted);">
									<Pencil class="h-3 w-3" aria-hidden="true" />
								</button>
								<form method="POST" action="?/deleteLibraryItem" use:enhance>
									<input type="hidden" name="itemId" value={item.id} />
									<button type="submit" aria-label={`Delete ${item.title}`} class="rounded p-1 cursor-pointer" style="color: var(--text-muted);">
										<Trash2 class="h-3 w-3" aria-hidden="true" />
									</button>
								</form>
							</div>
						</div>

						<div class="flex items-center justify-between gap-2">
							<button
								type="button"
								onclick={() => (assignItemId = assignItemId === item.id ? null : item.id)}
								class="bv-btn inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
								style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--accent-action);"
							>
								{#if assignItemId === item.id}
									<X class="h-3 w-3" aria-hidden="true" /><span>Close</span>
								{:else}
									<Send class="h-3 w-3" aria-hidden="true" /><span>Assign to Student(s)</span>
								{/if}
							</button>
						</div>

						{#if assignItemId === item.id}
							<form method="POST" action="?/assignLibraryItem" use:enhance={() => async ({ result, update }) => { if (result.type === 'success') assignItemId = null; await update(); }} class="space-y-2 border-t pt-2" style="border-color: var(--border-subtle);">
								<input type="hidden" name="libraryItemId" value={item.id} />
								{#if linkedStudents.length === 0}
									<p class="text-[11px]" style="color: var(--text-muted);">No linked students yet. Add students in Roster or Friends.</p>
								{:else}
									<div class="max-h-28 space-y-1 overflow-y-auto">
										{#each linkedStudents as st (st.id)}
											<label class="flex items-center gap-2 text-[11px] cursor-pointer" style="color: var(--text-primary);">
												<input type="checkbox" name="studentIds" value={st.id} />
												<span>{st.displayName} (@{st.username})</span>
											</label>
										{/each}
									</div>
									<button type="submit" class="bv-btn w-full rounded-md px-2.5 py-1 text-[11px] font-semibold text-[#FFFDF8] cursor-pointer" style="background-color: var(--accent-action);">
										Assign Selected
									</button>
								{/if}
							</form>
						{/if}
					{/if}
				</li>
			{/each}
		</ul>
	{/if}
</aside>
