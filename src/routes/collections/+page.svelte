<script lang="ts">
	import { Plus, Search, Upload } from '@lucide/svelte';
	import { exportPgnFile } from '$lib/chess/lessonExport';
	import { parsePgnFileToChapters } from '$lib/chess/pgnBatch';
	import CollectionsSidebar from '$lib/components/collections/CollectionsSidebar.svelte';
	import CollectionStudyRow from '$lib/components/collections/CollectionStudyRow.svelte';
	import PageShellHeader from '$lib/components/layout/PageShellHeader.svelte';
	import type { SavedStudyDetail, SavedStudySummary, StudyFolderItem } from '$lib/types/studies';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	let collections = $state<StudyFolderItem[]>([]);
	let studies = $state<SavedStudySummary[]>([]);
	let activeBucket = $state<'recent' | 'all' | string>('recent');
	let newCollectionName = $state('');
	let searchQuery = $state('');
	let sortBy = $state<'updated' | 'title' | 'chapters'>('updated');
	let busyId = $state<string | null>(null);
	let importing = $state(false);
	let dragActive = $state(false);
	let errorMessage = $state('');
	let statusMessage = $state('');
	let confirmClearRecent = $state(false);
	let initialized = $state(false);
	let fileInputEl = $state<HTMLInputElement | null>(null);

	$effect(() => {
		if (!initialized) {
			collections = data.collections;
			studies = data.studies;
			initialized = true;
		}
	});

	let recentStudies = $derived(studies.filter((s) => s.isRecent && s.collectionIds.length === 0));
	let visibleStudies = $derived.by(() => {
		const base =
			activeBucket === 'recent'
				? recentStudies
				: activeBucket === 'all'
					? studies
					: studies.filter((s) => s.collectionIds.includes(activeBucket));
		const q = searchQuery.trim().toLowerCase();
		const filtered = q
			? base.filter(
					(s) =>
						s.title.toLowerCase().includes(q) ||
						(s.players?.toLowerCase().includes(q) ?? false) ||
						(s.eco?.toLowerCase().includes(q) ?? false)
				)
			: base;
		return [...filtered].sort((a, b) => {
			if (sortBy === 'title') return a.title.localeCompare(b.title);
			if (sortBy === 'chapters') return b.chapterCount - a.chapterCount;
			return b.updatedAt.localeCompare(a.updatedAt);
		});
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
		const payload = (await res.json()) as { study: SavedStudyDetail };
		const prev = studies.find((s) => s.id === id);
		studies = [
			{
				id: payload.study.id,
				folderId: payload.study.folderId,
				collectionIds: payload.study.collectionIds,
				isRecent: payload.study.isRecent,
				sourceClassroomId: payload.study.sourceClassroomId,
				title: payload.study.title,
				description: payload.study.description,
				chapterCount: payload.study.chapters.length,
				updatedAt: payload.study.updatedAt,
				previewFen: prev?.previewFen,
				eco: prev?.eco,
				players: prev?.players
			},
			...studies
		];
	}

	async function deleteStudy(id: string): Promise<void> {
		busyId = id;
		const res = await fetch(`/api/studies/${encodeURIComponent(id)}`, { method: 'DELETE' });
		busyId = null;
		if (!res.ok) return;
		studies = studies.filter((s) => s.id !== id);
	}

	async function exportStudyPgn(study: SavedStudySummary): Promise<void> {
		busyId = study.id;
		const res = await fetch(`/api/studies/${encodeURIComponent(study.id)}`);
		busyId = null;
		if (!res.ok) return;
		const payload = (await res.json()) as { study: SavedStudyDetail };
		const first = payload.study.chapters[0];
		if (!first) return;
		exportPgnFile(first.moveTree, study.title || 'study');
	}

	async function clearRecent(): Promise<void> {
		const res = await fetch('/api/studies/recent', { method: 'DELETE' });
		confirmClearRecent = false;
		if (!res.ok) return;
		studies = studies.filter((s) => !(s.isRecent && s.collectionIds.length === 0));
	}

	async function importPgnFiles(files: FileList | null): Promise<void> {
		if (!files || files.length === 0) return;
		importing = true;
		errorMessage = '';
		statusMessage = '';
		const targetCollectionId =
			activeBucket !== 'recent' && activeBucket !== 'all' ? activeBucket : null;
		let importedCount = 0;

		for (const file of Array.from(files)) {
			const raw = await file.text();
			const parsed = parsePgnFileToChapters(raw, file.name);
			if (parsed.chapters.length === 0) continue;

			const res = await fetch('/api/studies', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					title: parsed.title,
					folderId: targetCollectionId,
					collectionIds: targetCollectionId ? [targetCollectionId] : [],
					chapters: parsed.chapters
				})
			});
			if (!res.ok) continue;
			const payload = (await res.json()) as { study: SavedStudyDetail };
			const ch0 = payload.study.chapters[0];
			studies = [
				{
					id: payload.study.id,
					folderId: payload.study.folderId,
					collectionIds: payload.study.collectionIds,
					isRecent: payload.study.isRecent,
					sourceClassroomId: payload.study.sourceClassroomId,
					title: payload.study.title,
					description: payload.study.description,
					chapterCount: payload.study.chapters.length,
					updatedAt: payload.study.updatedAt,
					previewFen: ch0?.startingFen,
					eco: ch0?.moveTree.headers?.eco
				},
				...studies
			];
			importedCount += 1;
		}

		importing = false;
		if (importedCount === 0) {
			errorMessage = 'No valid games found in the selected PGN file.';
		} else {
			statusMessage = `Imported ${importedCount} ${importedCount === 1 ? 'study' : 'studies'}.`;
			if (!targetCollectionId && activeBucket === 'recent') {
				activeBucket = 'all';
			}
		}
	}
</script>

<div class="min-h-screen px-4 py-6 sm:px-6">
	<PageShellHeader title="PGNs &amp; Collections" subtitle="Organize saved games across multiple collections" />

	<main class="mx-auto mt-6 grid max-w-6xl grid-cols-1 gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
		<CollectionsSidebar
			{collections}
			{studies}
			recentCount={recentStudies.length}
			{activeBucket}
			bind:newCollectionName
			{errorMessage}
			{statusMessage}
			onSelectBucket={(b) => (activeBucket = b)}
			onCreateCollection={() => void createCollection()}
			onDeleteCollection={(id) => void deleteCollection(id)}
		/>

		<section class="space-y-4 rounded-lg border p-5 shadow-sm" style="background-color: var(--bg-card); border-color: var(--border-subtle);">
			<div class="flex flex-wrap items-center justify-between gap-2 border-b pb-3" style="border-color: var(--border-subtle);">
				<h2 class="text-base font-bold" style="color: var(--text-primary);">
					{activeBucket === 'recent' ? 'Recent Auto-Saved Boards' : activeBucket === 'all' ? 'All Saved PGNs' : (collections.find((c) => c.id === activeBucket)?.name ?? 'Collection')}
				</h2>

				<div class="flex flex-wrap items-center gap-2">
					<input
						bind:this={fileInputEl}
						type="file"
						accept=".pgn,.txt"
						multiple
						class="hidden"
						onchange={(e) => {
							void importPgnFiles((e.currentTarget as HTMLInputElement).files);
							(e.currentTarget as HTMLInputElement).value = '';
						}}
					/>
					<button
						type="button"
						disabled={importing}
						onclick={() => fileInputEl?.click()}
						class="bv-btn inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold cursor-pointer"
						style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
					>
						<Upload class="h-3.5 w-3.5" aria-hidden="true" /><span>{importing ? 'Importing...' : 'Import PGN'}</span>
					</button>
					<a href="/analysis?new=1" class="bv-btn inline-flex items-center gap-1 rounded-md bg-[#185A3F] px-3 py-1.5 text-xs font-semibold text-[#FFFDF8] hover:bg-[#1F6E4E]">
						<Plus class="h-3.5 w-3.5" aria-hidden="true" /><span>New board</span>
					</a>
				</div>
			</div>

			<div class="flex flex-wrap items-center gap-2">
				<label class="relative min-w-[180px] flex-1">
					<Search class="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2" style="color: var(--text-muted);" aria-hidden="true" />
					<input
						type="search"
						bind:value={searchQuery}
						placeholder="Search by title, player, or ECO..."
						class="w-full rounded-md border py-1.5 pl-8 pr-3 text-xs"
						style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
					/>
				</label>
				<select
					bind:value={sortBy}
					aria-label="Sort studies"
					class="rounded-md border px-2.5 py-1.5 text-xs"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
				>
					<option value="updated">Sort: Updated</option>
					<option value="title">Sort: Title</option>
					<option value="chapters">Sort: Chapters</option>
				</select>
				{#if activeBucket === 'recent' && recentStudies.length > 0}
					{#if confirmClearRecent}
						<div class="flex items-center gap-1.5 text-xs">
							<button type="button" onclick={() => void clearRecent()} class="rounded-md bg-red-700 px-2.5 py-1 font-semibold text-white cursor-pointer">Confirm Clear</button>
							<button type="button" onclick={() => (confirmClearRecent = false)} class="rounded-md border px-2 py-1 cursor-pointer" style="border-color: var(--border-subtle);">Cancel</button>
						</div>
					{:else}
						<button type="button" onclick={() => (confirmClearRecent = true)} class="bv-btn rounded-md border px-2.5 py-1.5 text-xs font-medium cursor-pointer" style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-muted);">
							Clear Recent
						</button>
					{/if}
				{/if}
			</div>

			<div
				role="region"
				aria-label="PGN file dropzone"
				ondragover={(e) => { e.preventDefault(); dragActive = true; }}
				ondragleave={() => (dragActive = false)}
				ondrop={(e) => {
					e.preventDefault();
					dragActive = false;
					void importPgnFiles(e.dataTransfer?.files ?? null);
				}}
				class="rounded-md border border-dashed px-4 py-3 text-center text-xs transition-colors"
				style={dragActive
					? 'background-color: color-mix(in srgb, var(--accent-action) 10%, var(--bg-elevated)); border-color: var(--accent-action); color: var(--text-primary);'
					: 'background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-muted);'}
			>
				Drop a <span class="font-mono">.pgn</span> file here to import single or multi-game studies
			</div>

			{#if visibleStudies.length === 0}
				<p class="py-8 text-center text-xs" style="color: var(--text-muted);">No PGNs match this view yet.</p>
			{:else}
				<div class="space-y-3">
					{#each visibleStudies as study (study.id)}
						<CollectionStudyRow
							{study}
							{collections}
							{busyId}
							onToggleCollection={(s, cid) => void toggleCollectionMembership(s, cid)}
							onDuplicate={(id) => void duplicateStudy(id)}
							onDelete={(id) => void deleteStudy(id)}
							onExport={(s) => void exportStudyPgn(s)}
						/>
					{/each}
				</div>
			{/if}
		</section>
	</main>
</div>
