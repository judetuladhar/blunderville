<script lang="ts">
	import { getPieceSvg } from '$lib/chess/pieces';
	import { preferences } from '$lib/stores/preferences.svelte';
	import {
		DEFAULT_BOARD_SIZE,
		MAX_BOARD_SIZE,
		MIN_BOARD_SIZE,
		type BgMoodId,
		type BoardThemeId,
		type PieceSetId
	} from '$lib/types/db';

	let { compact = false }: { compact?: boolean } = $props();

	const BOARD_THEMES: Array<{ id: BoardThemeId; label: string; light: string; dark: string }> = [
		{ id: 'paper', label: 'Paper', light: '#F0E4CE', dark: '#8C6D4F' },
		{ id: 'brown', label: 'Maple', light: '#F0D9B5', dark: '#B58863' },
		{ id: 'green', label: 'Green', light: '#EEEED2', dark: '#769656' },
		{ id: 'slate', label: 'Slate', light: '#DEE3E6', dark: '#8CA2AD' }
	];

	const PIECE_OPTIONS: Array<{ id: PieceSetId; label: string }> = [
		{ id: 'cburnett', label: 'Cburnett' },
		{ id: 'merida', label: 'Merida' },
		{ id: 'alpha', label: 'Alpha' }
	];

	const BG_MOODS: Array<{ id: BgMoodId; label: string }> = [
		{ id: 'warm', label: 'Warm Paper' },
		{ id: 'slate', label: 'Nordic Slate' },
		{ id: 'studio', label: 'Studio' }
	];
</script>

<div class={compact ? 'space-y-3 text-xs' : 'space-y-4 text-xs'}>
	<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
		<div class="space-y-1.5">
			<span class="block text-[11px] font-bold uppercase tracking-wide" style="color: var(--text-muted);">
				Piece Movement
			</span>
			<div class="grid grid-cols-2 gap-1 rounded-md border p-0.5" style="background-color: var(--bg-elevated); border-color: var(--border-subtle);">
				{#each [['glide', 'Glide'], ['instant', 'Instant']] as [val, label] (val)}
					<button
						type="button"
						onclick={() => preferences.update({ moveAnimation: val as 'glide' | 'instant' })}
						class="rounded-md px-2 py-1 font-semibold cursor-pointer"
						style={preferences.moveAnimation === val
							? 'background-color: var(--bg-card); color: var(--text-primary); box-shadow: 0 1px 2px rgba(0,0,0,0.08);'
							: 'color: var(--text-muted);'}
					>
						{label}
					</button>
				{/each}
			</div>
		</div>

		<div class="space-y-1.5">
			<span class="block text-[11px] font-bold uppercase tracking-wide" style="color: var(--text-muted);">
				Move Notation
			</span>
			<div class="grid grid-cols-2 gap-1 rounded-md border p-0.5" style="background-color: var(--bg-elevated); border-color: var(--border-subtle);">
				{#each [['letter', 'Letter (Nf3)'], ['figurine', 'Piece (♘f3)']] as [val, label] (val)}
					<button
						type="button"
						onclick={() => preferences.update({ notationStyle: val as 'letter' | 'figurine' })}
						class="rounded-md px-2 py-1 font-semibold cursor-pointer"
						style={preferences.notationStyle === val
							? 'background-color: var(--bg-card); color: var(--text-primary); box-shadow: 0 1px 2px rgba(0,0,0,0.08);'
							: 'color: var(--text-muted);'}
					>
						{label}
					</button>
				{/each}
			</div>
		</div>
	</div>

	<div class="space-y-1.5">
		<span class="block text-[11px] font-bold uppercase tracking-wide" style="color: var(--text-muted);">
			Board Theme
		</span>
		<div class="grid grid-cols-4 gap-1.5">
			{#each BOARD_THEMES as theme (theme.id)}
				{@const active = preferences.boardTheme === theme.id}
				<button
					type="button"
					onclick={() => preferences.update({ boardTheme: theme.id })}
					class="bv-btn flex flex-col items-center gap-1 rounded-md border p-1.5 cursor-pointer"
					style={active
						? 'background-color: var(--bg-elevated); border-color: var(--accent-action);'
						: 'background-color: var(--bg-elevated); border-color: var(--border-subtle);'}
				>
					<span class="grid h-5 w-8 grid-cols-2 overflow-hidden rounded border" style="border-color: var(--border-subtle);">
						<span style={`background-color: ${theme.light};`}></span>
						<span style={`background-color: ${theme.dark};`}></span>
					</span>
					<span class="text-[10px] font-semibold" style="color: var(--text-primary);">{theme.label}</span>
				</button>
			{/each}
		</div>
	</div>

	<div class="space-y-1.5">
		<span class="block text-[11px] font-bold uppercase tracking-wide" style="color: var(--text-muted);">
			Piece Set
		</span>
		<div class="grid grid-cols-3 gap-1.5">
			{#each PIECE_OPTIONS as opt (opt.id)}
				{@const active = preferences.pieceSet === opt.id}
				<button
					type="button"
					onclick={() => preferences.update({ pieceSet: opt.id })}
					class="bv-btn flex items-center justify-center gap-1.5 rounded-md border px-2 py-1.5 cursor-pointer"
					style={active
						? 'background-color: var(--bg-elevated); border-color: var(--accent-action); color: var(--text-primary);'
						: 'background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-muted);'}
				>
					<span class="h-5 w-5 shrink-0">{@html getPieceSvg({ color: 'w', type: 'n' }, opt.id)}</span>
					<span class="text-[11px] font-semibold">{opt.label}</span>
				</button>
			{/each}
		</div>
	</div>

	<div class="space-y-1.5">
		<div class="flex items-center justify-between">
			<span class="block text-[11px] font-bold uppercase tracking-wide" style="color: var(--text-muted);">
				Board Size
			</span>
			<div class="flex items-center gap-2">
				<span class="font-mono text-[11px] font-semibold" style="color: var(--text-primary);">
					{preferences.boardSize}px
				</span>
				<button
					type="button"
					disabled={preferences.boardSize === DEFAULT_BOARD_SIZE}
					onclick={() => preferences.update({ boardSize: DEFAULT_BOARD_SIZE })}
					class="rounded-md border px-1.5 py-0.5 text-[10px] font-semibold transition-colors disabled:opacity-40 cursor-pointer disabled:cursor-default"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
				>
					Reset
				</button>
			</div>
		</div>
		<input
			type="range"
			min={MIN_BOARD_SIZE}
			max={MAX_BOARD_SIZE}
			step="8"
			value={preferences.boardSize}
			aria-label="Board size in pixels"
			oninput={(e) => preferences.update({ boardSize: Number((e.currentTarget as HTMLInputElement).value) })}
			class="w-full accent-[var(--accent-action)] cursor-pointer"
		/>
	</div>

	<div class="space-y-1.5">
		<span class="block text-[11px] font-bold uppercase tracking-wide" style="color: var(--text-muted);">
			Background Ambience
		</span>
		<div class="grid grid-cols-3 gap-1.5">
			{#each BG_MOODS as mood (mood.id)}
				{@const active = preferences.bgMood === mood.id}
				<button
					type="button"
					onclick={() => preferences.update({ bgMood: mood.id })}
					class="bv-btn rounded-md border px-2 py-1.5 text-[11px] font-semibold cursor-pointer"
					style={active
						? 'background-color: var(--accent-action); border-color: var(--accent-action); color: #FFFDF8;'
						: 'background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);'}
				>
					{mood.label}
				</button>
			{/each}
		</div>
	</div>
</div>
