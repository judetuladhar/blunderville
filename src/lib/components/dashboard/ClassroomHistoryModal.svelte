<script lang="ts">
	import { enhance } from '$app/forms';
	import { Search, Trash2, X } from '@lucide/svelte';
	import type { ClassroomHistoryItem } from '$lib/server/dashboard/queries';

	let {
		open,
		history,
		onClose
	}: {
		open: boolean;
		history: ClassroomHistoryItem[];
		onClose: () => void;
	} = $props();

	let query = $state('');
	let statusFilter = $state<'all' | 'live' | 'draft' | 'ended'>('all');
	let coachFilter = $state('all');
	let confirmRemoveId = $state<string | null>(null);

	let coaches = $derived(Array.from(new Set(history.map((h) => h.coachDisplayName))).sort());

	let filtered = $derived(
		history.filter((item) => {
			if (statusFilter !== 'all' && item.status !== statusFilter) {
				return false;
			}
			if (coachFilter !== 'all' && item.coachDisplayName !== coachFilter) {
				return false;
			}
			const q = query.trim().toLowerCase();
			if (!q) {
				return true;
			}
			return (
				item.title.toLowerCase().includes(q) ||
				item.coachDisplayName.toLowerCase().includes(q) ||
				(item.joinCode ?? '').toLowerCase().includes(q)
			);
		})
	);

	function handleKeydown(event: KeyboardEvent): void {
		if (open && event.key === 'Escape') {
			onClose();
		}
	}
</script>

<svelte:window onkeydown={handleKeydown} />

{#if open}
	<div class="fixed inset-0 z-50 flex items-center justify-center p-4">
		<button
			type="button"
			aria-label="Close classroom history"
			onclick={onClose}
			class="bv-backdrop-in fixed inset-0 bg-black/50 cursor-pointer"
		></button>

		<div
			role="dialog"
			aria-modal="true"
			aria-labelledby="history-modal-title"
			class="bv-modal-in relative z-10 flex max-h-[85vh] w-full max-w-2xl flex-col rounded-lg border p-5 shadow-lg"
			style="background-color: var(--bg-card); border-color: var(--border-subtle);"
		>
			<div class="flex items-center justify-between gap-3">
				<h2 id="history-modal-title" class="text-lg font-bold" style="color: var(--text-primary);">
					All Classrooms
				</h2>
				<button
					type="button"
					onclick={onClose}
					aria-label="Close modal"
					class="bv-btn rounded-md border p-1.5 cursor-pointer"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
				>
					<X class="h-4 w-4" aria-hidden="true" />
				</button>
			</div>

			<div class="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
				<div class="relative sm:col-span-1">
					<Search
						class="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4"
						style="color: var(--text-muted);"
						aria-hidden="true"
					/>
					<input
						type="search"
						bind:value={query}
						placeholder="Search title or code"
						aria-label="Search classrooms"
						class="w-full rounded-md border py-1.5 pl-8 pr-3 text-sm"
						style="background-color: var(--bg-canvas); border-color: var(--border-subtle); color: var(--text-primary);"
					/>
				</div>

				<select
					bind:value={statusFilter}
					aria-label="Filter by status"
					class="rounded-md border px-2.5 py-1.5 text-sm"
					style="background-color: var(--bg-canvas); border-color: var(--border-subtle); color: var(--text-primary);"
				>
					<option value="all">All statuses</option>
					<option value="live">Live</option>
					<option value="draft">Draft</option>
					<option value="ended">Ended</option>
				</select>

				<select
					bind:value={coachFilter}
					aria-label="Filter by coach"
					class="rounded-md border px-2.5 py-1.5 text-sm"
					style="background-color: var(--bg-canvas); border-color: var(--border-subtle); color: var(--text-primary);"
				>
					<option value="all">All coaches</option>
					{#each coaches as coachName (coachName)}
						<option value={coachName}>{coachName}</option>
					{/each}
				</select>
			</div>

			<div class="mt-4 flex-1 overflow-y-auto pr-1">
				{#if filtered.length > 0}
					<ul class="space-y-2">
						{#each filtered as item (item.classroomId)}
							<li class="flex items-center gap-2">
								<a
									href={item.joinCode ? `/rooms/${item.joinCode}` : '#'}
									class="bv-btn flex min-w-0 flex-1 items-center justify-between gap-3 rounded-md border px-3.5 py-2.5 text-sm"
									style="background-color: var(--bg-canvas); border-color: var(--border-subtle);"
								>
									<div class="min-w-0">
										<p class="truncate font-semibold" style="color: var(--text-primary);">{item.title}</p>
										<p class="text-xs" style="color: var(--text-muted);">
											Coach {item.coachDisplayName} · {item.status}
										</p>
									</div>
									{#if item.joinCode}
										<span
											class="shrink-0 rounded-md border px-2 py-0.5 font-mono text-xs font-semibold"
											style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--accent-brand);"
										>
											{item.joinCode}
										</span>
									{/if}
								</a>
								{#if item.status === 'ended'}
									{#if confirmRemoveId === item.classroomId}
										<form method="POST" action="?/removeHistory" use:enhance class="flex shrink-0 items-center gap-1">
											<input type="hidden" name="classroomId" value={item.classroomId} />
											<button type="submit" class="rounded-md bg-red-700 px-2 py-1 text-xs font-semibold text-white cursor-pointer">Yes</button>
											<button type="button" onclick={() => (confirmRemoveId = null)} class="rounded-md border px-2 py-1 text-xs cursor-pointer" style="border-color: var(--border-subtle);">No</button>
										</form>
									{:else}
										<button
											type="button"
											onclick={() => (confirmRemoveId = item.classroomId)}
											aria-label={`Remove ${item.title} from history`}
											class="bv-btn shrink-0 rounded-md border p-2 text-[var(--text-muted)] hover:text-red-700 cursor-pointer"
											style="background-color: var(--bg-canvas); border-color: var(--border-subtle);"
										>
											<Trash2 class="h-4 w-4" aria-hidden="true" />
										</button>
									{/if}
								{/if}
							</li>
						{/each}
					</ul>
				{:else}
					<p class="py-8 text-center text-sm" style="color: var(--text-muted);">
						No matching classrooms found.
					</p>
				{/if}
			</div>
		</div>
	</div>
{/if}
