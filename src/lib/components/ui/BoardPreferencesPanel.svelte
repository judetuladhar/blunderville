<script lang="ts">
	import { getPieceSvg } from '$lib/chess/pieces';
	import { preferences } from '$lib/stores/preferences.svelte';
	import { themeStore } from '$lib/stores/theme.svelte';
	import type {
		BgTextureId,
		BoardTextureId,
		BoardThemeId,
		PieceSetId
	} from '$lib/types/db';

	let { compact = false }: { compact?: boolean } = $props();

	const BOARD_THEMES: Array<{ id: BoardThemeId; label: string; light: string; dark: string }> = [
		{ id: 'paper', label: 'Paper', light: '#F0E4CE', dark: '#8C6D4F' },
		{ id: 'brown', label: 'Maple', light: '#F0D9B5', dark: '#B58863' },
		{ id: 'green', label: 'Green', light: '#EEEED2', dark: '#769656' },
		{ id: 'slate', label: 'Slate', light: '#DEE3E6', dark: '#8CA2AD' }
	];

	const BOARD_TEXTURES: Array<{ id: BoardTextureId; label: string }> = [
		{ id: 'clean', label: 'Clean' },
		{ id: 'wood', label: 'Wood' },
		{ id: 'marble', label: 'Marble' }
	];

	const BG_TEXTURES: Array<{ id: BgTextureId; label: string }> = [
		{ id: 'paper', label: 'Paper' },
		{ id: 'clean', label: 'Clean' },
		{ id: 'wood', label: 'Wood' },
		{ id: 'marble', label: 'Marble' }
	];

	const PIECE_OPTIONS: Array<{ id: PieceSetId; label: string }> = [
		{ id: 'cburnett', label: 'Cburnett' },
		{ id: 'merida', label: 'Merida' },
		{ id: 'alpha', label: 'Alpha' }
	];

	let activeThemeColors = $derived(
		BOARD_THEMES.find((t) => t.id === preferences.boardTheme) ?? BOARD_THEMES[0]
	);
	let effectiveLightColor = $derived(preferences.boardLightColor || activeThemeColors.light);
	let effectiveDarkColor = $derived(preferences.boardDarkColor || activeThemeColors.dark);
	let effectiveBgColor = $derived(
		preferences.bgColor || (themeStore.isDark ? '#15121F' : '#F7F2E7')
	);
</script>

<div class={compact ? 'space-y-3 text-xs' : 'space-y-4 text-xs'}>
	<div class="space-y-2">
		<div class="flex items-center justify-between">
			<span class="block text-[11px] font-bold uppercase tracking-wide" style="color: var(--text-muted);">
				Board Colors & Texture
			</span>
			{#if preferences.boardLightColor || preferences.boardDarkColor}
				<button
					type="button"
					onclick={() => preferences.update({ boardLightColor: '', boardDarkColor: '' })}
					class="rounded-md border px-1.5 py-0.5 text-[10px] font-semibold cursor-pointer"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
				>
					Reset Colors
				</button>
			{/if}
		</div>

		<div class="grid grid-cols-2 gap-2">
			<label
				class="flex items-center justify-between gap-2 rounded-md border px-2 py-1.5 cursor-pointer"
				style="background-color: var(--bg-elevated); border-color: var(--border-subtle);"
			>
				<span class="text-[11px] font-semibold" style="color: var(--text-primary);">Light Squares</span>
				<input
					type="color"
					value={effectiveLightColor}
					aria-label="Light squares color"
					oninput={(e) => preferences.update({ boardLightColor: e.currentTarget.value })}
					class="h-5 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
				/>
			</label>

			<label
				class="flex items-center justify-between gap-2 rounded-md border px-2 py-1.5 cursor-pointer"
				style="background-color: var(--bg-elevated); border-color: var(--border-subtle);"
			>
				<span class="text-[11px] font-semibold" style="color: var(--text-primary);">Dark Squares</span>
				<input
					type="color"
					value={effectiveDarkColor}
					aria-label="Dark squares color"
					oninput={(e) => preferences.update({ boardDarkColor: e.currentTarget.value })}
					class="h-5 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
				/>
			</label>
		</div>

		<div class="grid grid-cols-4 gap-1.5">
			{#each BOARD_THEMES as theme (theme.id)}
				{@const active =
					preferences.boardTheme === theme.id &&
					!preferences.boardLightColor &&
					!preferences.boardDarkColor}
				<button
					type="button"
					onclick={() =>
						preferences.update({
							boardTheme: theme.id,
							boardLightColor: '',
							boardDarkColor: ''
						})}
					class="bv-btn flex flex-col items-center gap-1 rounded-md border p-1.5 cursor-pointer"
					style={active
						? 'background-color: var(--bg-elevated); border-color: var(--accent-action);'
						: 'background-color: var(--bg-elevated); border-color: var(--border-subtle);'}
				>
					<span class="grid h-4 w-7 grid-cols-2 overflow-hidden rounded border" style="border-color: var(--border-subtle);">
						<span style={`background-color: ${theme.light};`}></span>
						<span style={`background-color: ${theme.dark};`}></span>
					</span>
					<span class="text-[10px] font-semibold" style="color: var(--text-primary);">{theme.label}</span>
				</button>
			{/each}
		</div>

		<div class="grid grid-cols-3 gap-1 rounded-md border p-0.5" style="background-color: var(--bg-elevated); border-color: var(--border-subtle);">
			{#each BOARD_TEXTURES as tex (tex.id)}
				<button
					type="button"
					onclick={() => preferences.update({ boardTexture: tex.id })}
					class="rounded-md px-2 py-1 text-[11px] font-semibold cursor-pointer"
					style={preferences.boardTexture === tex.id
						? 'background-color: var(--bg-card); color: var(--text-primary); box-shadow: 0 1px 2px rgba(0,0,0,0.08);'
						: 'color: var(--text-muted);'}
				>
					{tex.label}
				</button>
			{/each}
		</div>
	</div>

	<div class="space-y-2 border-t pt-2.5" style="border-color: var(--border-subtle);">
		<div class="flex items-center justify-between">
			<span class="block text-[11px] font-bold uppercase tracking-wide" style="color: var(--text-muted);">
				Workspace Background
			</span>
			{#if preferences.bgColor}
				<button
					type="button"
					onclick={() => preferences.update({ bgColor: '' })}
					class="rounded-md border px-1.5 py-0.5 text-[10px] font-semibold cursor-pointer"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
				>
					Reset
				</button>
			{/if}
		</div>

		<div class="flex items-center gap-2">
			<label
				class="flex flex-1 items-center justify-between gap-2 rounded-md border px-2 py-1.5 cursor-pointer"
				style="background-color: var(--bg-elevated); border-color: var(--border-subtle);"
			>
				<span class="text-[11px] font-semibold" style="color: var(--text-primary);">Background Color</span>
				<input
					type="color"
					value={effectiveBgColor}
					aria-label="Workspace background color"
					oninput={(e) => preferences.update({ bgColor: e.currentTarget.value })}
					class="h-5 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
				/>
			</label>
		</div>

		<div class="grid grid-cols-4 gap-1 rounded-md border p-0.5" style="background-color: var(--bg-elevated); border-color: var(--border-subtle);">
			{#each BG_TEXTURES as tex (tex.id)}
				<button
					type="button"
					onclick={() => preferences.update({ bgTexture: tex.id })}
					class="rounded-md px-1.5 py-1 text-[10px] font-semibold cursor-pointer"
					style={preferences.bgTexture === tex.id
						? 'background-color: var(--bg-card); color: var(--text-primary); box-shadow: 0 1px 2px rgba(0,0,0,0.08);'
						: 'color: var(--text-muted);'}
				>
					{tex.label}
				</button>
			{/each}
		</div>
	</div>

	<div class="space-y-1.5 border-t pt-2.5" style="border-color: var(--border-subtle);">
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
			Board Sounds
		</span>
		<div class="grid grid-cols-2 gap-1 rounded-md border p-0.5" style="background-color: var(--bg-elevated); border-color: var(--border-subtle);">
			{#each [[true, 'On'], [false, 'Muted']] as [val, label] (String(val))}
				<button
					type="button"
					onclick={() => preferences.setSoundEnabled(val as boolean)}
					class="rounded-md px-2 py-1 font-semibold cursor-pointer"
					style={preferences.soundEnabled === val
						? 'background-color: var(--bg-card); color: var(--text-primary); box-shadow: 0 1px 2px rgba(0,0,0,0.08);'
						: 'color: var(--text-muted);'}
				>
					{label}
				</button>
			{/each}
		</div>
	</div>
</div>
