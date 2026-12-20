<script lang="ts">
	import { BookOpen, Lock } from '@lucide/svelte';
	import { parseFenTurn } from '$lib/chess/fen';
	import { fetchMastersOpening, type MastersResponse } from '$lib/chess/mastersClient';
	import { formatSan } from '$lib/chess/notation';
	import SanText from '$lib/components/chess/SanText.svelte';
	import { preferences } from '$lib/stores/preferences.svelte';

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

	let loading = $state(false);
	let result = $state<MastersResponse | null>(null);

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
		<div class="flex items-center justify-between gap-2">
			<div class="flex items-center gap-1.5 text-xs font-semibold" style="color: var(--text-primary);">
				<BookOpen class="h-3.5 w-3.5" style="color: var(--accent-brand);" aria-hidden="true" />
				<span>Masters Database</span>
			</div>
			{#if result?.status === 'ok'}
				<span class="text-[11px]" style="color: var(--text-muted);">
					{(result.white + result.draws + result.black).toLocaleString()} games
				</span>
			{/if}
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
		{:else if result?.status === 'illegal_fen'}
			<p
				class="rounded-md border px-3 py-2 text-xs"
				style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-muted);"
			>
				Custom / Kingless FEN: openings lookup requires a legal chess position.
			</p>
		{:else if !result || result.status !== 'ok'}
			<p
				class="rounded-md border px-3 py-2 text-xs"
				style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-muted);"
			>
				{result?.error ?? 'Masters database unavailable for this position.'}
			</p>
		{:else if result.moves.length === 0}
			<p
				class="rounded-md border px-3 py-2 text-xs"
				style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-muted);"
			>
				No master games recorded from this position.
			</p>
		{:else}
			{@const grandTotal = totalGames(result.white, result.draws, result.black)}
			<div class="flex h-2 w-full overflow-hidden rounded-md border" style="border-color: var(--border-subtle);">
				<div style={`width: ${pct(result.white, grandTotal)}; background-color: #FFFDF8;`}></div>
				<div style={`width: ${pct(result.draws, grandTotal)}; background-color: #9CA3AF;`}></div>
				<div style={`width: ${pct(result.black, grandTotal)}; background-color: #1E1B18;`}></div>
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

			{#if result.topGames.length > 0}
				<div class="border-t pt-2" style="border-color: var(--border-subtle);">
					<p class="mb-1 text-[11px] font-semibold uppercase" style="color: var(--text-muted);">
						Top Master Games
					</p>
					<ul class="space-y-1 text-[11px]" style="color: var(--text-muted);">
						{#each result.topGames.slice(0, 4) as game (game.id)}
							<li class="truncate">
								{game.white} vs {game.black} {game.year ? `(${game.year})` : ''}
							</li>
						{/each}
					</ul>
				</div>
			{/if}
		{/if}
	</div>
{/if}
