<script lang="ts">
	import { Cpu, Eye, EyeOff, Lock } from '@lucide/svelte';
	import { fetchPositionEval, type EvalLine, type EvalResponse } from '$lib/chess/evalClient';
	import { uciPvToSan } from '$lib/chess/notation';
	import SanText from '$lib/components/chess/SanText.svelte';
	import { preferences } from '$lib/stores/preferences.svelte';

	let {
		fen,
		locked = false,
		classroomCode,
		onBestLineChange
	}: {
		fen: string;
		locked?: boolean;
		classroomCode?: string;
		onBestLineChange?: (evalData: EvalResponse | null, showArrows: boolean) => void;
	} = $props();

	let multiPv = $state(3);
	let showArrows = $state(true);
	let loading = $state(false);
	let result = $state<EvalResponse | null>(null);

	function formatScore(line: EvalLine): string {
		if (typeof line.mate === 'number') {
			return line.mate > 0 ? `#${line.mate}` : `#-${Math.abs(line.mate)}`;
		}
		if (typeof line.cp === 'number') {
			const pawns = line.cp / 100;
			const sign = pawns > 0 ? '+' : '';
			return `${sign}${pawns.toFixed(2)}`;
		}
		return '0.00';
	}

	$effect(() => {
		const targetFen = fen;
		const pvCount = multiPv;
		const code = classroomCode;
		const isLocked = locked;

		if (isLocked) {
			loading = false;
			result = null;
			onBestLineChange?.(null, false);
			return;
		}

		const controller = new AbortController();
		loading = true;
		const timer = setTimeout(() => {
			void fetchPositionEval(targetFen, {
				multiPv: pvCount,
				classroomCode: code,
				signal: controller.signal
			})
				.then((res) => {
					if (controller.signal.aborted) return;
					result = res;
					loading = false;
					onBestLineChange?.(res, showArrows);
				})
				.catch((err: unknown) => {
					if (controller.signal.aborted || (err instanceof Error && err.name === 'AbortError')) {
						return;
					}
					loading = false;
					result = { status: 'unavailable', lines: [], error: 'Evaluation request failed.' };
					onBestLineChange?.(null, false);
				});
		}, 300);

		return () => {
			clearTimeout(timer);
			controller.abort();
		};
	});

	$effect(() => {
		onBestLineChange?.(locked ? null : result, showArrows);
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
			Engine evaluation is currently disabled for your view.
		</p>
	</div>
{:else}
	<div class="space-y-3">
		<div class="flex flex-wrap items-center justify-between gap-2">
			<div class="flex items-center gap-1.5 text-xs font-semibold" style="color: var(--text-primary);">
				<Cpu class="h-3.5 w-3.5" style="color: var(--accent-brand);" aria-hidden="true" />
				<span>Cloud Engine</span>
				{#if result?.depth}
					<span class="font-mono text-[11px] font-normal" style="color: var(--text-muted);">
						d{result.depth}
					</span>
				{/if}
			</div>

			<div class="flex items-center gap-1.5">
				<label class="flex items-center gap-1 text-[11px]" style="color: var(--text-muted);">
					<span>Lines</span>
					<select
						bind:value={multiPv}
						aria-label="Engine MultiPV lines"
						class="rounded-md border px-1.5 py-0.5 text-xs"
						style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
					>
						{#each [1, 2, 3, 4, 5] as n (n)}
							<option value={n}>{n}</option>
						{/each}
					</select>
				</label>

				<button
					type="button"
					onclick={() => (showArrows = !showArrows)}
					aria-pressed={showArrows}
					class="bv-btn inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium cursor-pointer"
					style={showArrows
						? 'background-color: var(--accent-action); border-color: var(--accent-action); color: #FFFDF8;'
						: 'background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-muted);'}
				>
					{#if showArrows}
						<Eye class="h-3 w-3" aria-hidden="true" />
					{:else}
						<EyeOff class="h-3 w-3" aria-hidden="true" />
					{/if}
					<span>Arrow</span>
				</button>
			</div>
		</div>

		{#if loading}
			<div class="space-y-2" aria-label="Loading evaluation">
				{#each [1, 2, 3] as row (row)}
					<div
						class="h-8 animate-pulse rounded-md border"
						style="background-color: var(--bg-elevated); border-color: var(--border-subtle);"
					></div>
				{/each}
			</div>
		{:else if result?.status === 'illegal_fen'}
			<p
				class="rounded-md border px-3 py-2 text-xs"
				style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-muted);"
			>
				Custom / Kingless FEN: engine evaluation requires both kings and a legal position.
			</p>
		{:else if !result || result.status !== 'ok' || result.lines.length === 0}
			<p
				class="rounded-md border px-3 py-2 text-xs"
				style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-muted);"
			>
				{result?.error ?? 'Cloud evaluation unavailable for this position.'}
			</p>
		{:else}
			<ul class="space-y-1.5">
				{#each result.lines as line, idx (`${idx}-${line.pv[0] ?? ''}`)}
					<li
						class="flex items-baseline gap-2 rounded-md border px-2.5 py-1.5 text-xs"
						style="background-color: var(--bg-elevated); border-color: var(--border-subtle);"
					>
						<span
							class="shrink-0 rounded-md px-1.5 py-0.5 font-mono text-[11px] font-bold"
							style="background-color: var(--bg-card); color: var(--accent-brand);"
						>
							{formatScore(line)}
						</span>
						<span class="min-w-0 break-words font-medium" style="color: var(--text-primary);">
							<SanText text={uciPvToSan(fen, line.pv, preferences.notationStyle, 8)} />
						</span>
					</li>
				{/each}
			</ul>
		{/if}
	</div>
{/if}
