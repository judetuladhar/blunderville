<script lang="ts">
	import { MoreHorizontal } from '@lucide/svelte';
	import { EVAL_GLYPHS, MOVE_GLYPHS, NICHE_GLYPHS } from '$lib/chess/glyphs';
	import type { EvalGlyph, MoveGlyph, NicheGlyph } from '$lib/chess/types';

	let {
		disabled = false,
		moveGlyph = undefined,
		evalGlyph = undefined,
		nicheGlyph = undefined,
		showBoardBadges = true,
		onMoveGlyph,
		onEvalGlyph,
		onNicheGlyph,
		onToggleBoardBadges
	}: {
		disabled?: boolean;
		moveGlyph?: MoveGlyph;
		evalGlyph?: EvalGlyph;
		nicheGlyph?: NicheGlyph;
		showBoardBadges?: boolean;
		onMoveGlyph: (g: MoveGlyph | undefined) => void;
		onEvalGlyph: (g: EvalGlyph | undefined) => void;
		onNicheGlyph: (g: NicheGlyph | undefined) => void;
		onToggleBoardBadges: () => void;
	} = $props();

	let moreOpen = $state(false);
</script>

<div class="space-y-2">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<span class="text-xs font-semibold uppercase tracking-wide" style="color: var(--text-muted);">
			Annotations
		</span>
		<button
			type="button"
			onclick={onToggleBoardBadges}
			aria-pressed={showBoardBadges}
			title="Toggle move quality badge on the chessboard"
			class="bv-btn rounded-md border px-2 py-0.5 text-[11px] font-medium cursor-pointer"
			style={showBoardBadges
				? 'background-color: var(--accent-action); border-color: var(--accent-action); color: #FFFDF8;'
				: 'background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-muted);'}
		>
			{showBoardBadges ? 'Board Badges: On' : 'Board Badges: Off'}
		</button>
	</div>

	<div class="flex flex-wrap items-center gap-1">
		{#each MOVE_GLYPHS as item (item.symbol)}
			{@const active = moveGlyph === item.symbol}
			<button
				type="button"
				{disabled}
				aria-label={item.label}
				onclick={() => onMoveGlyph(active ? undefined : item.symbol)}
				class="group bv-btn relative rounded-md border px-2 py-0.5 text-xs font-bold cursor-pointer disabled:opacity-40"
				style={active
					? `background-color: ${item.bgHex}; border-color: ${item.bgHex}; color: ${item.textHex};`
					: 'background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);'}
			>
				{item.symbol}
				<span
					role="tooltip"
					class="pointer-events-none absolute bottom-full left-1/2 z-50 mb-1.5 -translate-x-1/2 whitespace-nowrap rounded-md border px-2 py-0.5 text-[11px] font-medium opacity-0 shadow-sm transition-opacity duration-75 group-hover:opacity-100 group-focus-visible:opacity-100"
					style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
				>
					{item.label}
				</span>
			</button>
		{/each}
	</div>

	<div class="relative flex flex-wrap items-center gap-1">
		{#each EVAL_GLYPHS as item (item.symbol)}
			{@const active = evalGlyph === item.symbol}
			<button
				type="button"
				{disabled}
				aria-label={item.label}
				onclick={() => onEvalGlyph(active ? undefined : item.symbol)}
				class="group bv-btn relative rounded-md border px-2 py-0.5 text-xs font-semibold cursor-pointer disabled:opacity-40"
				style={active
					? `background-color: ${item.bgHex}; border-color: ${item.bgHex}; color: ${item.textHex};`
					: 'background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);'}
			>
				{item.symbol}
				<span
					role="tooltip"
					class="pointer-events-none absolute bottom-full left-1/2 z-50 mb-1.5 -translate-x-1/2 whitespace-nowrap rounded-md border px-2 py-0.5 text-[11px] font-medium opacity-0 shadow-sm transition-opacity duration-75 group-hover:opacity-100 group-focus-visible:opacity-100"
					style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
				>
					{item.label}
				</span>
			</button>
		{/each}

		<button
			type="button"
			{disabled}
			aria-label="More positional and tactical symbols"
			aria-expanded={moreOpen}
			onclick={() => (moreOpen = !moreOpen)}
			class="group bv-btn relative inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium cursor-pointer disabled:opacity-40"
			style={nicheGlyph || moreOpen
				? 'background-color: var(--accent-brand); border-color: var(--accent-brand); color: #FFFDF8;'
				: 'background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);'}
		>
			<MoreHorizontal class="h-3.5 w-3.5" aria-hidden="true" />
			<span>{nicheGlyph ?? 'More'}</span>
			<span
				role="tooltip"
				class="pointer-events-none absolute bottom-full left-1/2 z-50 mb-1.5 -translate-x-1/2 whitespace-nowrap rounded-md border px-2 py-0.5 text-[11px] font-medium opacity-0 shadow-sm transition-opacity duration-75 group-hover:opacity-100 group-focus-visible:opacity-100"
				style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
			>
				More symbols
			</span>
		</button>

		{#if moreOpen && !disabled}
			<div
				class="absolute right-0 top-full z-30 mt-1 flex flex-wrap gap-1 rounded-md border p-1.5 shadow-md"
				style="background-color: var(--bg-card); border-color: var(--border-subtle);"
			>
				{#each NICHE_GLYPHS as item (item.symbol)}
					{@const active = nicheGlyph === item.symbol}
					<button
						type="button"
						aria-label={item.label}
						onclick={() => {
							onNicheGlyph(active ? undefined : item.symbol);
							moreOpen = false;
						}}
						class="group bv-btn relative rounded-md border px-2 py-1 text-xs font-semibold cursor-pointer"
						style={active
							? `background-color: ${item.bgHex}; border-color: ${item.bgHex}; color: ${item.textHex};`
							: 'background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);'}
					>
						{item.symbol}
						<span
							role="tooltip"
							class="pointer-events-none absolute bottom-full left-1/2 z-50 mb-1.5 -translate-x-1/2 whitespace-nowrap rounded-md border px-2 py-0.5 text-[11px] font-medium opacity-0 shadow-sm transition-opacity duration-75 group-hover:opacity-100 group-focus-visible:opacity-100"
							style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
						>
							{item.label}
						</span>
					</button>
				{/each}
			</div>
		{/if}
	</div>
</div>
