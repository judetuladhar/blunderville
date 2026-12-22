<script lang="ts">
	import { Clock, Copy, FolderPlus, Layers, Plus, Trash2 } from '@lucide/svelte';
	import PageShellHeader from '$lib/components/layout/PageShellHeader.svelte';
	import type { SavedStudySummary, StudyFolderItem } from '$lib/types/studies';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	let collections = $state<StudyFolderItem[]>([]);
	let studies = $state<SavedStudySummary[]>([]);
	let activeBucket = $state<'recent' | 'all' | string>('recent');
	let newCollectionName = $state('');
	let busyId = $state<string | null>(null);
	let errorMessage = $state('');
	let confirmClearRecent = $state(false);
	let initialized = $state(false);

	$effect(() => {
		if (!initialized) {
			collections = data.collections;
			studies = data.studies;
			initialized = true;
		}
	});

	let recentStudies = $derived(studies.filter((s) => s.isRecent && s.collectionIds.length === 0));
	let visibleStudies = $derived.by(() => {
		if (activeBucket === 'recent') return recentStudies;
		if (activeBucket === 'all') return studies;
		return studies.filter((s) => s.collectionIds.includes(activeBucket));
	});

	async function createCollection(): Promise<void> {
		const name = newCollectionName.trim();
		if (!name) return;
		errorMessage = '';
		const res = await fetch('/api/study-folders', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ name })
		});
		if (!res.ok) {
			errorMessage = 'Could not create collection.';
			return;
		}
		const payload = (await res.json()) as { folder: StudyFolderItem };
		collections = [...collections, payload.folder];
		newCollectionName = '';
		activeBucket = payload.folder.id;
	}

	async function deleteCollection(id: string): Promise<void> {
		const res = await fetch(`/api/study-folders/${encodeURIComponent(id)}`, { method: 'DELETE' });
		if (!res.ok) return;
		collections = collections.filter((c) => c.id !== id);
		studies = studies.map((s) => ({
			...s,
			collectionIds: s.collectionIds.filter((cid) => cid !== id)
		}));
		if (activeBucket === id) activeBucket = 'recent';
	}

	async function toggleCollectionMembership(study: SavedStudySummary, colId: string): Promise<void> {
		busyId = study.id;
		const has = study.collectionIds.includes(colId);
		const nextIds = has
			? study.collectionIds.filter((id) => id !== colId)
			: [...study.collectionIds, colId];
		const res = await fetch(`/api/studies/${encodeURIComponent(study.id)}`, {
			method: 'PUT',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ collectionIds: nextIds })
		});
		busyId = null;
		if (!res.ok) return;
		studies = studies.map((s) =>
			s.id === study.id
				? { ...s, collectionIds: nextIds, isRecent: nextIds.length > 0 ? false : s.isRecent }
				: s
		);
	}

	async function duplicateStudy(id: string): Promise<void> {
		busyId = id;
		const res = await fetch(`/api/studies/${encodeURIComponent(id)}/duplicate`, { method: 'POST' });
		busyId = null;
		if (!res.ok) return;
		const payload = (await res.json()) as { study: SavedStudySummary & { chapters?: unknown[] } };
		const created: SavedStudySummary = {
			id: payload.study.id,
			folderId: payload.study.folderId,
			collectionIds: payload.study.collectionIds,
			isRecent: payload.study.isRecent,
			sourceClassroomId: payload.study.sourceClassroomId,
			title: payload.study.title,
			description: payload.study.description,
			chapterCount: payload.study.chapters?.length ?? 1,
			updatedAt: payload.study.updatedAt
		};
		studies = [created, ...studies];
	}

	async function deleteStudy(id: string): Promise<void> {
		busyId = id;
		const res = await fetch(`/api/studies/${encodeURIComponent(id)}`, { method: 'DELETE' });
		busyId = null;
		if (!res.ok) return;
		studies = studies.filter((s) => s.id !== id);
	}

	async function clearRecent(): Promise<void> {
		const res = await fetch('/api/studies/recent', { method: 'DELETE' });
		confirmClearRecent = false;
		if (!res.ok) return;
		studies = studies.filter((s) => !(s.isRecent && s.collectionIds.length === 0));
	}
</script>

<div class="min-h-screen px-4 py-6 sm:px-6">
	<PageShellHeader title="PGNs &amp; Collections" subtitle="Organize saved games across multiple collections" />

	<main class="mx-auto mt-6 grid max-w-5xl grid-cols-1 gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
		<aside class="space-y-4 rounded-lg border p-4 shadow-sm" style="background-color: var(--bg-card); border-color: var(--border-subtle);">
			<div class="flex items-center justify-between">
				<h2 class="text-xs font-bold uppercase tracking-wide" style="color: var(--text-muted);">Collections</h2>
				<a href="/analysis" class="bv-btn inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-[#FFFDF8]" style="background-color: var(--accent-action);">
					<Plus class="h-3 w-3" aria-hidden="true" /><span>New Board</span>
				</a>
			</div>

			<div class="space-y-1.5 text-xs">
				<button
					type="button"
					onclick={() => (activeBucket = 'recent')}
					class="flex w-full items-center justify-between rounded-md border px-3 py-2 font-semibold cursor-pointer"
					style={activeBucket === 'recent' ? 'background-color: var(--accent-brand); border-color: var(--accent-brand); color: #FFFDF8;' : 'background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);'}
				>
					<span class="inline-flex items-center gap-1.5"><Clock class="h-3.5 w-3.5" aria-hidden="true" /><span>Recent (Auto-Saved)</span></span>
					<span class="font-mono text-[11px]">{recentStudies.length}</span>
				</button>

				<button
					type="button"
					onclick={() => (activeBucket = 'all')}
					class="flex w-full items-center justify-between rounded-md border px-3 py-2 font-semibold cursor-pointer"
					style={activeBucket === 'all' ? 'background-color: var(--accent-brand); border-color: var(--accent-brand); color: #FFFDF8;' : 'background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);'}
				>
					<span class="inline-flex items-center gap-1.5"><Layers class="h-3.5 w-3.5" aria-hidden="true" /><span>All Saved PGNs</span></span>
					<span class="font-mono text-[11px]">{studies.length}</span>
				</button>

				{#each collections as col (col.id)}
					{@const count = studies.filter((s) => s.collectionIds.includes(col.id)).length}
					<div class="flex items-center gap-1">
						<button
							type="button"
							onclick={() => (activeBucket = col.id)}
							class="flex flex-1 items-center justify-between rounded-md border px-3 py-2 text-left font-medium cursor-pointer"
							style={activeBucket === col.id ? 'background-color: var(--accent-brand); border-color: var(--accent-brand); color: #FFFDF8;' : 'background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);'}
						>
							<span class="truncate">{col.name}</span>
							<span class="font-mono text-[11px]">{count}</span>
						</button>
						<button
							type="button"
							onclick={() => void deleteCollection(col.id)}
							aria-label={`Delete ${col.name}`}
							class="rounded-md border p-2 text-[var(--text-muted)] hover:text-red-700 cursor-pointer"
							style="background-color: var(--bg-elevated); border-color: var(--border-subtle);"
						>
							<Trash2 class="h-3.5 w-3.5" aria-hidden="true" />
						</button>
					</div>
				{/each}
			</div>

			<form onsubmit={(e) => { e.preventDefault(); void createCollection(); }} class="flex gap-1.5 border-t pt-3" style="border-color: var(--border-subtle);">
				<input
					type="text"
					bind:value={newCollectionName}
					placeholder="New collection name..."
					class="min-w-0 flex-1 rounded-md border px-2.5 py-1.5 text-xs"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
				/>
				<button type="submit" aria-label="Create collection" class="bv-btn rounded-md px-2.5 py-1.5 text-xs font-semibold text-[#FFFDF8] cursor-pointer" style="background-color: var(--accent-action);">
					<FolderPlus class="h-3.5 w-3.5" aria-hidden="true" />
				</button>
			</form>
			{#if errorMessage}<p class="text-xs text-red-700">{errorMessage}</p>{/if}
		</aside>

		<section class="space-y-3 rounded-lg border p-5 shadow-sm" style="background-color: var(--bg-card); border-color: var(--border-subtle);">
			<div class="flex flex-wrap items-center justify-between gap-2 border-b pb-3" style="border-color: var(--border-subtle);">
				<h2 class="text-base font-bold" style="color: var(--text-primary);">
					{activeBucket === 'recent' ? 'Recent Auto-Saved Boards' : activeBucket === 'all' ? 'All Saved PGNs' : (collections.find((c) => c.id === activeBucket)?.name ?? 'Collection')}
				</h2>

				{#if activeBucket === 'recent' && recentStudies.length > 0}
					{#if confirmClearRecent}
						<div class="flex items-center gap-1.5 text-xs">
							<button type="button" onclick={() => void clearRecent()} class="rounded-md bg-red-700 px-2.5 py-1 font-semibold text-white cursor-pointer">Confirm Clear</button>
							<button type="button" onclick={() => (confirmClearRecent = false)} class="rounded-md border px-2 py-1 cursor-pointer" style="border-color: var(--border-subtle);">Cancel</button>
						</div>
					{:else}
						<button type="button" onclick={() => (confirmClearRecent = true)} class="bv-btn rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer" style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-muted);">
							Clear Recent
						</button>
					{/if}
				{/if}
			</div>

			{#if visibleStudies.length === 0}
				<p class="py-8 text-center text-xs" style="color: var(--text-muted);">No PGNs in this view yet.</p>
			{:else}
				<div class="space-y-3">
					{#each visibleStudies as study (study.id)}
						<article class="bv-card-lift space-y-2.5 rounded-md border p-3.5" style="background-color: var(--bg-elevated); border-color: var(--border-subtle);">
							<div class="flex flex-wrap items-center justify-between gap-2">
								<div>
									<a href={`/analysis?study=${encodeURIComponent(study.id)}`} class="text-sm font-bold hover:underline" style="color: var(--text-primary);">
										{study.title}
									</a>
									<p class="text-[11px]" style="color: var(--text-muted);">
										{study.chapterCount} {study.chapterCount === 1 ? 'chapter' : 'chapters'} · Updated {study.updatedAt.slice(0, 10)}
									</p>
								</div>

								<div class="flex flex-wrap items-center gap-1.5 text-xs">
									<a href={`/analysis?study=${encodeURIComponent(study.id)}`} class="bv-btn rounded-md px-2.5 py-1 font-semibold text-[#FFFDF8]" style="background-color: var(--accent-action);">
										Open
									</a>
									<button type="button" disabled={busyId === study.id} onclick={() => void duplicateStudy(study.id)} class="bv-btn inline-flex items-center gap-1 rounded-md border px-2 py-1 font-medium cursor-pointer" style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);">
										<Copy class="h-3 w-3" aria-hidden="true" /><span>Duplicate</span>
									</button>
									<button type="button" disabled={busyId === study.id} onclick={() => void deleteStudy(study.id)} aria-label={`Delete ${study.title}`} class="bv-btn rounded-md border p-1.5 text-[var(--text-muted)] hover:text-red-700 cursor-pointer" style="background-color: var(--bg-card); border-color: var(--border-subtle);">
										<Trash2 class="h-3.5 w-3.5" aria-hidden="true" />
									</button>
								</div>
							</div>

							{#if collections.length > 0}
								<div class="flex flex-wrap items-center gap-1.5 border-t pt-2 text-[11px]" style="border-color: var(--border-subtle);">
									<span style="color: var(--text-muted);">In collections:</span>
									{#each collections as col (col.id)}
										{@const member = study.collectionIds.includes(col.id)}
										<button
											type="button"
											disabled={busyId === study.id}
											onclick={() => void toggleCollectionMembership(study, col.id)}
											class="rounded-md border px-2 py-0.5 font-medium cursor-pointer"
											style={member ? 'background-color: var(--accent-brand); border-color: var(--accent-brand); color: #FFFDF8;' : 'background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-muted);'}
										>
											{member ? '✓ ' : '+ '}{col.name}
										</button>
									{/each}
								</div>
							{/if}
						</article>
					{/each}
				</div>
			{/if}
		</section>
	</main>
</div>
