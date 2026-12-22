<script lang="ts">
	import { onDestroy } from 'svelte';
	import { Cpu, Eye, EyeOff, Lock } from '@lucide/svelte';
	import { fetchPositionEval, type EvalLine, type EvalResponse } from '$lib/chess/evalClient';
	import { computeWdlFromScore, evaluateLocalPosition } from '$lib/chess/localStockfish';
	import { uciPvToSan } from '$lib/chess/notation';
	import { validatePositionForEngine } from '$lib/chess/positionValidator';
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
	let targetDepth = $state(16);
	let localEngineEnabled = $state(true);
	let showArrows = $state(true);
	let loading = $state(false);
	let engineSource = $state<'cloud' | 'local'>('cloud');
	let result = $state<EvalResponse | null>(null);

	let validation = $derived(validatePositionForEngine(fen));
	let wdl = $derived(result?.status === 'ok' ? computeWdlFromScore(result.lines[0] ?? null) : null);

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
		const depthTarget = targetDepth;
		const useLocal = localEngineEnabled;
		const code = classroomCode;
		const isLocked = locked;
		const posCheck = validation;

		if (isLocked || !posCheck.valid) {
			loading = false;
			result = null;
			onBestLineChange?.(null, false);
			return;
		}

		const controller = new AbortController();
		loading = true;
		result = null;
		engineSource = 'cloud';
		onBestLineChange?.(null, false);

		const timer = setTimeout(() => {
			void (async () => {
				try {
					const cloud = await fetchPositionEval(targetFen, {
						multiPv: pvCount,
						classroomCode: code,
						signal: controller.signal
					});
					if (controller.signal.aborted) return;

					if (cloud.status === 'ok' && cloud.lines.length > 0) {
						engineSource = 'cloud';
						result = cloud;
						loading = false;
						onBestLineChange?.(cloud, showArrows);
						return;
					}

					if (useLocal) {
						engineSource = 'local';
						const finalLocal = await evaluateLocalPosition(targetFen, {
							multiPv: pvCount,
							targetDepth: depthTarget,
							signal: controller.signal,
							onUpdate: (partial) => {
								if (controller.signal.aborted) return;
								result = partial;
								onBestLineChange?.(partial, showArrows);
							}
						});
						if (controller.signal.aborted) return;
						result = finalLocal;
						loading = false;
						onBestLineChange?.(finalLocal.status === 'ok' ? finalLocal : null, showArrows);
						return;
					}

					result = cloud;
					loading = false;
					onBestLineChange?.(null, false);
				} catch (err: unknown) {
					if (controller.signal.aborted || (err instanceof Error && err.name === 'AbortError')) {
						return;
					}
					loading = false;
					result = { status: 'unavailable', lines: [], error: 'Evaluation request failed.' };
					onBestLineChange?.(null, false);
				}
			})();
		}, 250);

		return () => {
			clearTimeout(timer);
			controller.abort();
		};
	});

	$effect(() => {
		onBestLineChange?.(locked || !validation.valid ? null : result, showArrows);
	});

	onDestroy(() => {
		onBestLineChange?.(null, false);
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
{:else if !validation.valid}
	<div
		class="space-y-2 rounded-md border p-4 text-xs"
		style="background-color: var(--bg-elevated); border-color: var(--border-subtle);"
	>
		<div class="flex items-center gap-2 font-semibold" style="color: var(--text-primary);">
			<span class="h-2 w-2 rounded-full" style="background-color: #d97706;"></span>
			<span>Unevaluable position</span>
		</div>
		<p style="color: var(--text-muted);">{validation.reason}</p>
	</div>
{:else}
	<div class="space-y-3">
		<div class="flex flex-wrap items-center justify-between gap-2">
			<div class="flex items-center gap-1.5 text-xs font-semibold" style="color: var(--text-primary);">
				<Cpu class="h-3.5 w-3.5" style="color: var(--accent-brand);" aria-hidden="true" />
				<span>{engineSource === 'local' ? 'Local Stockfish' : 'Cloud Engine'}</span>
				{#if result?.depth}
					<span class="font-mono text-[11px] font-normal" style="color: var(--text-muted);">
						d{result.depth}
					</span>
				{/if}
			</div>

			<div class="flex flex-wrap items-center gap-1.5">
				<label class="flex items-center gap-1 text-[11px]" style="color: var(--text-muted);">
					<span>Lines</span>
					<select
						bind:value={multiPv}
						class="rounded-md border px-1.5 py-0.5 text-xs"
						style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
					>
						{#each [1, 2, 3, 4, 5] as n (n)}
							<option value={n}>{n}</option>
						{/each}
					</select>
				</label>

				<label class="flex items-center gap-1 text-[11px]" style="color: var(--text-muted);">
					<span>Depth</span>
					<select
						bind:value={targetDepth}
						class="rounded-md border px-1.5 py-0.5 text-xs"
						style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
					>
						{#each [14, 16, 18, 20, 22] as d (d)}
							<option value={d}>{d}</option>
						{/each}
					</select>
				</label>

				<button
					type="button"
					onclick={() => (localEngineEnabled = !localEngineEnabled)}
					aria-pressed={localEngineEnabled}
					class="bv-btn rounded-md border px-2 py-0.5 text-[11px] font-medium cursor-pointer"
					style={localEngineEnabled
						? 'background-color: var(--accent-action); border-color: var(--accent-action); color: #FFFDF8;'
						: 'background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-muted);'}
				>
					Local: {localEngineEnabled ? 'On' : 'Off'}
				</button>

				<button
					type="button"
					onclick={() => (showArrows = !showArrows)}
					aria-pressed={showArrows}
					class="bv-btn inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium cursor-pointer"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
				>
					{#if showArrows}
						<Eye class="h-3 w-3" aria-hidden="true" />
					{:else}
						<EyeOff class="h-3 w-3" aria-hidden="true" />
					{/if}
					<span>Arrows</span>
				</button>
			</div>
		</div>

		{#if wdl}
			<div class="space-y-1">
				<div class="flex justify-between text-[10px] font-mono" style="color: var(--text-muted);">
					<span>W {wdl.winPct}%</span>
					<span>D {wdl.drawPct}%</span>
					<span>B {wdl.lossPct}%</span>
				</div>
				<div class="flex h-2 w-full overflow-hidden rounded-sm border" style="border-color: var(--border-subtle);">
					<div style={`width: ${wdl.winPct}%; background-color: #FFFDF8;`}></div>
					<div style={`width: ${wdl.drawPct}%; background-color: #9CA3AF;`}></div>
					<div style={`width: ${wdl.lossPct}%; background-color: #1E1B18;`}></div>
				</div>
			</div>
		{/if}

		{#if loading && (!result || result.lines.length === 0)}
			<div class="space-y-2" aria-label="Evaluating position">
				{#each [1, 2, 3] as row (row)}
					<div
						class="h-8 animate-pulse rounded-md border"
						style="background-color: var(--bg-elevated); border-color: var(--border-subtle);"
					></div>
				{/each}
			</div>
		{:else if result?.status === 'ok' && result.lines.length > 0}
			<ul class="space-y-1.5">
				{#each result.lines as line, idx (idx)}
					<li
						class="flex items-start gap-2 rounded-md border px-2.5 py-1.5 text-xs"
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
		{:else}
			<p class="text-xs" style="color: var(--text-muted);">
				{result?.error ?? 'No evaluation lines available for this position.'}
			</p>
		{/if}
	</div>
{/if}
