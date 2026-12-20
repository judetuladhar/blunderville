<script lang="ts">
	import { BookOpen, Lock } from '@lucide/svelte';
	import { parseFenTurn } from '$lib/chess/fen';
	import {
		DEFAULT_EXPLORER_FILTERS,
		fetchMastersOpening,
		type ExplorerFilters,
		type MastersResponse
	} from '$lib/chess/mastersClient';
	import { formatSan } from '$lib/chess/notation';
	import OpeningsFilterPopover from '$lib/components/chess/OpeningsFilterPopover.svelte';
	import SanText from '$lib/components/chess/SanText.svelte';
	import { preferences } from '$lib/stores/preferences.svelte';

	const TOKEN_STORAGE_KEY = 'bv_lichess_explorer_token';

	let {
		fen,
		locked = false,
		classroomCode,
		canPlayMove = false,
		onPlayUci
	}: {
		fen: string;
		locked?: boolean;
		classroomCode?: string;
		canPlayMove?: boolean;
		onPlayUci?: (uci: string) => void;
	} = $props();

	let filters = $state<ExplorerFilters>({ ...DEFAULT_EXPLORER_FILTERS });
	let clientToken = $state('');
	let loading = $state(false);
	let result = $state<MastersResponse | null>(null);

	$effect(() => {
		if (typeof window === 'undefined') return;
		try {
			const saved = window.localStorage.getItem(TOKEN_STORAGE_KEY);
			if (saved && !clientToken) clientToken = saved;
		} catch {
			// Ignore storage errors
		}
	});

	$effect(() => {
		if (typeof window === 'undefined') return;
		try {
			if (clientToken.trim()) window.localStorage.setItem(TOKEN_STORAGE_KEY, clientToken.trim());
			else window.localStorage.removeItem(TOKEN_STORAGE_KEY);
		} catch {
			// Ignore storage errors
		}
	});

	function totalGames(w: number, d: number, b: number): number {
		return Math.max(1, w + d + b);
	}

	function pct(part: number, total: number): string {
		return `${Math.round((part / Math.max(1, total)) * 100)}%`;
	}

	$effect(() => {
		const targetFen = fen;
		const code = classroomCode;
		const isLocked = locked;
		const activeFilters: ExplorerFilters = {
			db: filters.db,
			ratings: [...filters.ratings],
			speeds: [...filters.speeds],
			since: filters.since,
			until: filters.until
		};
		const token = clientToken;

		if (isLocked) {
			loading = false;
			result = null;
			return;
		}

		const controller = new AbortController();
		loading = true;
		const timer = setTimeout(() => {
			void fetchMastersOpening(targetFen, {
				classroomCode: code,
				filters: activeFilters,
				clientToken: token,
				signal: controller.signal
			})
				.then((res) => {
					if (controller.signal.aborted) return;
					result = res;
					loading = false;
				})
				.catch((err: unknown) => {
					if (controller.signal.aborted || (err instanceof Error && err.name === 'AbortError')) {
						return;
					}
					loading = false;
					result = {
						status: 'unavailable',
						white: 0,
						draws: 0,
						black: 0,
						moves: [],
						topGames: [],
						error: 'Openings lookup failed.'
					};
				});
		}, 300);

		return () => {
			clearTimeout(timer);
			controller.abort();
		};
	});
</script>

{#if locked}
	<div
		class="flex flex-col items-center justify-center gap-2 rounded-md border p-6 text-center"
		style="background-color: var(--bg-elevated); border-color: var(--border-subtle);"
	>
		<Lock class="h-5 w-5" style="color: var(--text-muted);" aria-hidden="true" />
		<p class="text-sm font-semibold" style="color: var(--text-primary);">Locked by Coach</p>
		<p class="text-xs" style="color: var(--text-muted);">
			Openings database is currently disabled for your view.
		</p>
	</div>
{:else}
	<div class="space-y-3">
		<div class="flex flex-wrap items-center justify-between gap-2">
			<div class="flex items-center gap-1.5 text-xs font-semibold" style="color: var(--text-primary);">
				<BookOpen class="h-3.5 w-3.5" style="color: var(--accent-brand);" aria-hidden="true" />
				<div class="inline-flex rounded-md border p-0.5 text-[11px]" style="background-color: var(--bg-elevated); border-color: var(--border-subtle);">
					{#each [['masters', 'Masters'], ['lichess', 'Lichess']] as [dbKey, label] (dbKey)}
						<button
							type="button"
							onclick={() => (filters = { ...filters, db: dbKey as 'masters' | 'lichess' })}
							class="rounded-md px-2 py-0.5 font-semibold cursor-pointer"
							style={filters.db === dbKey
								? 'background-color: var(--bg-card); color: var(--text-primary);'
								: 'color: var(--text-muted);'}
						>
							{label}
						</button>
					{/each}
				</div>
			</div>

			<div class="flex items-center gap-2">
				{#if result?.status === 'ok'}
					<span class="text-[11px]" style="color: var(--text-muted);">
						{(result.white + result.draws + result.black).toLocaleString()} games
					</span>
				{/if}
				<OpeningsFilterPopover bind:filters bind:clientToken />
			</div>
		</div>

		{#if loading}
			<div class="space-y-2" aria-label="Loading openings">
				{#each [1, 2, 3, 4] as row (row)}
					<div
						class="h-7 animate-pulse rounded-md border"
						style="background-color: var(--bg-elevated); border-color: var(--border-subtle);"
					></div>
				{/each}
			</div>
		{:else if result?.status === 'ok' && result.moves.length > 0}
			{@const total = totalGames(result.white, result.draws, result.black)}
			<div class="space-y-1">
				<div class="flex h-2.5 w-full overflow-hidden rounded-md border" style="border-color: var(--border-subtle);">
					<div style={`width: ${pct(result.white, total)}; background-color: #FFFDF8;`} title="White wins"></div>
					<div style={`width: ${pct(result.draws, total)}; background-color: #9CA3AF;`} title="Draws"></div>
					<div style={`width: ${pct(result.black, total)}; background-color: #1E1B18;`} title="Black wins"></div>
				</div>
				<div class="flex justify-between text-[10px]" style="color: var(--text-muted);">
					<span>White {pct(result.white, total)}</span>
					<span>Draw {pct(result.draws, total)}</span>
					<span>Black {pct(result.black, total)}</span>
				</div>
			</div>

			<div class="space-y-1">
				{#each result.moves.slice(0, 8) as move (move.uci)}
					{@const moveTotal = totalGames(move.white, move.draws, move.black)}
					<button
						type="button"
						disabled={!canPlayMove || !onPlayUci}
						onclick={() => onPlayUci?.(move.uci)}
						class="flex w-full items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-left text-xs disabled:cursor-default cursor-pointer"
						style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
					>
						<span class="w-12 font-bold">
							<SanText text={formatSan(move.san, preferences.notationStyle, parseFenTurn(fen))} />
						</span>
						<span class="w-14 font-mono text-[11px]" style="color: var(--text-muted);">
							{(move.white + move.draws + move.black).toLocaleString()}
						</span>
						<div class="flex h-2 flex-1 overflow-hidden rounded-sm border" style="border-color: var(--border-subtle);">
							<div style={`width: ${pct(move.white, moveTotal)}; background-color: #FFFDF8;`}></div>
							<div style={`width: ${pct(move.draws, moveTotal)}; background-color: #9CA3AF;`}></div>
							<div style={`width: ${pct(move.black, moveTotal)}; background-color: #1E1B18;`}></div>
						</div>
					</button>
				{/each}
			</div>
		{:else if result?.status === 'auth_required'}
			<p class="rounded-md border p-3 text-xs" style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-muted);">
				{result.error}
			</p>
		{:else}
			<p class="text-xs" style="color: var(--text-muted);">
				{result?.error ?? 'No database games found for this position.'}
			</p>
		{/if}
	</div>
{/if}
