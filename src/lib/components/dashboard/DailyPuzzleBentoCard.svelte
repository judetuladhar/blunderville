<script lang="ts">
	import { Chess } from 'chess.js';
	import { ExternalLink, Lightbulb, Puzzle, RotateCcw } from '@lucide/svelte';
	import { normalizeLichessDailyPuzzle } from '$lib/chess/dailyPuzzle';
	import { EMPTY_ANNOTATIONS, type PromotionPiece } from '$lib/chess/types';
	import Chessboard from '$lib/components/chess/Chessboard.svelte';
	import type { DailyPuzzleData, UserStreakState } from '$lib/types/streaks';

	let {
		initialSolved = false,
		readOnlyDemo = false,
		onStreakUpdated,
		onDemoSolved
	}: {
		initialSolved?: boolean;
		readOnlyDemo?: boolean;
		onStreakUpdated?: (next: UserStreakState) => void;
		onDemoSolved?: () => void;
	} = $props();

	let puzzle = $state<DailyPuzzleData | null>(null);
	let loading = $state(true);
	let fen = $state('');
	let lastMove = $state<{ from: string; to: string } | null>(null);
	let stepIdx = $state(0);
	let status = $state<'playing' | 'wrong' | 'solved'>('playing');
	let hintSquare = $state<string | null>(null);
	let solvedToday = $state(false);

	$effect(() => {
		solvedToday = initialSolved;
	});

	function resetPuzzleState(p: DailyPuzzleData): void {
		puzzle = p;
		fen = p.fen;
		lastMove = p.lastMove;
		stepIdx = 0;
		status = 'playing';
		hintSquare = null;
	}

	$effect(() => {
		let cancelled = false;
		loading = true;
		void (async () => {
			try {
				const res = await fetch('/api/chess/daily-puzzle');
				const payload = (await res.json()) as {
					puzzle?: DailyPuzzleData | null;
					solvedToday?: boolean;
				};
				if (cancelled) return;
				if (!readOnlyDemo && typeof payload.solvedToday === 'boolean') solvedToday = payload.solvedToday;
				if (payload.puzzle) {
					resetPuzzleState(payload.puzzle);
					loading = false;
					return;
				}
			} catch {
				// Fall through to browser CORS fetch
			}

			try {
				const corsRes = await fetch('https://lichess.org/api/puzzle/daily', {
					headers: { Accept: 'application/json' }
				});
				if (!cancelled && corsRes.ok) {
					const parsed = normalizeLichessDailyPuzzle(await corsRes.json());
					if (parsed) resetPuzzleState(parsed);
				}
			} catch {
				// Ignore
			} finally {
				if (!cancelled) loading = false;
			}
		})();

		return () => {
			cancelled = true;
		};
	});

	async function markSolved(puzzleId: string): Promise<void> {
		solvedToday = true;
		if (readOnlyDemo) {
			onDemoSolved?.();
			return;
		}
		try {
			const res = await fetch('/api/chess/daily-puzzle', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ puzzleId })
			});
			if (res.ok) {
				const payload = (await res.json()) as { streak?: UserStreakState };
				if (payload.streak) onStreakUpdated?.(payload.streak);
			}
		} catch {
			// Ignore network errors
		}
	}

	function handleMove(from: string, to: string, promo?: PromotionPiece): void {
		if (!puzzle || status === 'solved') return;
		const expectedUci = puzzle.solution[stepIdx];
		if (!expectedUci) return;

		const chess = new Chess(fen);
		try {
			const played = chess.move({ from, to, promotion: promo ?? 'q' });
			if (!played) return;
			const playedUci = `${from}${to}${played.promotion ?? ''}`;
			const isCorrect =
				playedUci === expectedUci ||
				(`${from}${to}` === expectedUci.slice(0, 4) && expectedUci.length === 4);

			if (!isCorrect) {
				status = 'wrong';
				return;
			}

			fen = chess.fen();
			lastMove = { from, to };
			hintSquare = null;
			status = 'playing';
			const nextIdx = stepIdx + 1;

			if (nextIdx >= puzzle.solution.length) {
				stepIdx = nextIdx;
				status = 'solved';
				void markSolved(puzzle.puzzleId);
				return;
			}

			stepIdx = nextIdx;
			const replyUci = puzzle.solution[nextIdx];
			setTimeout(() => {
				if (!puzzle) return;
				try {
					const replyChess = new Chess(fen);
					const rf = replyUci.slice(0, 2);
					const rt = replyUci.slice(2, 4);
					const rp = replyUci.length > 4 ? (replyUci[4] as PromotionPiece) : undefined;
					const rep = replyChess.move({ from: rf, to: rt, promotion: rp });
					if (rep) {
						fen = replyChess.fen();
						lastMove = { from: rf, to: rt };
						stepIdx = nextIdx + 1;
					}
				} catch {
					// Ignore invalid auto-reply
				}
			}, 300);
		} catch {
			// Ignore illegal move
		}
	}

	let annotations = $derived(
		hintSquare
			? { arrows: [], highlights: [{ square: hintSquare, color: 'yellow' as const }] }
			: EMPTY_ANNOTATIONS
	);
</script>

<section
	data-tour="dash-daily-puzzle"
	class="space-y-3 rounded-lg border p-5 shadow-sm"
	style="background-color: var(--bg-card); border-color: var(--border-subtle);"
	aria-label="Daily Tactical Puzzle"
>
	<div class="flex items-center justify-between gap-2">
		<div class="flex items-center gap-2">
			<Puzzle class="h-4 w-4" style="color: var(--accent-brand);" aria-hidden="true" />
			<h2 class="text-base font-semibold" style="color: var(--text-primary);">Daily Puzzle</h2>
		</div>
		{#if puzzle}
			<span class="font-mono text-xs font-semibold" style="color: var(--text-muted);">
				{puzzle.rating}
			</span>
		{/if}
	</div>

	{#if loading}
		<div
			class="aspect-square w-full animate-pulse rounded-md border"
			style="background-color: var(--bg-elevated); border-color: var(--border-subtle);"
		></div>
	{:else if puzzle}
		<div class="mx-auto w-full max-w-[280px]">
			<Chessboard
				{fen}
				orientation={puzzle.orientation}
				{lastMove}
				{annotations}
				readOnly={status === 'solved'}
				allowArrows={false}
				onMove={handleMove}
			/>
		</div>

		<div class="flex items-center justify-between gap-2 text-xs">
			<span class="inline-flex items-center gap-1.5 font-medium" style="color: var(--text-primary);">
				<span
					class="h-2 w-2 rounded-full"
					style={status === 'solved' || solvedToday
						? 'background-color: var(--accent-action);'
						: status === 'wrong'
							? 'background-color: #b91c1c;'
							: 'background-color: var(--accent-brand);'}
				></span>
				<span>
					{#if status === 'solved'}
						Solved!
					{:else if status === 'wrong'}
						Not quite. Try again.
					{:else}
						{puzzle.orientation === 'w' ? 'White' : 'Black'} to move
					{/if}
				</span>
			</span>

			<div class="flex items-center gap-1.5">
				{#if status !== 'solved'}
					<button
						type="button"
						onclick={() => (hintSquare = puzzle?.solution[stepIdx]?.slice(0, 2) ?? null)}
						class="bv-btn inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium cursor-pointer"
						style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
					>
						<Lightbulb class="h-3 w-3" aria-hidden="true" /><span>Hint</span>
					</button>
				{/if}
				<button
					type="button"
					onclick={() => puzzle && resetPuzzleState(puzzle)}
					aria-label="Reset daily puzzle"
					class="bv-btn rounded-md border p-1 cursor-pointer"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
				>
					<RotateCcw class="h-3 w-3" aria-hidden="true" />
				</button>
			</div>
		</div>

		<div class="border-t pt-2.5 text-xs" style="border-color: var(--border-subtle);">
			<a
				href={`/analysis?fen=${encodeURIComponent(puzzle.fen)}`}
				class="inline-flex items-center gap-1 font-medium hover:underline"
				style="color: var(--accent-action);"
			>
				<span>Open in Analysis</span>
				<ExternalLink class="h-3 w-3" aria-hidden="true" />
			</a>
		</div>
	{:else}
		<p class="py-6 text-center text-xs" style="color: var(--text-muted);">
			Daily puzzle is temporarily unavailable.
		</p>
	{/if}
</section>
