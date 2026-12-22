<script lang="ts">
	import { MoreHorizontal, RotateCcw } from '@lucide/svelte';

	let {
		onResetBoard,
		onLoadPgn
	}: {
		onResetBoard: () => void;
		onLoadPgn?: (pgn: string) => void;
	} = $props();

	let open = $state(false);
	let loadInput = $state('');
</script>

<div class="relative">
	<button
		type="button"
		onclick={() => (open = !open)}
		aria-label="Board menu"
		aria-expanded={open}
		class="bv-btn inline-flex items-center rounded-md border px-2 py-1 text-xs font-medium cursor-pointer"
		style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
	>
		<MoreHorizontal class="h-3.5 w-3.5" aria-hidden="true" />
	</button>

	{#if open}
		<div
			class="bv-popover-in absolute bottom-full right-0 z-40 mb-1.5 w-64 space-y-2 rounded-md border p-2.5 text-xs shadow-lg"
			style="background-color: var(--bg-card); border-color: var(--border-subtle);"
		>
			<button
				type="button"
				onclick={() => {
					open = false;
					onResetBoard();
				}}
				class="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left font-medium hover:bg-[var(--bg-elevated)] cursor-pointer"
				style="color: var(--text-primary);"
			>
				<RotateCcw class="h-3.5 w-3.5" aria-hidden="true" />
				<span>Reset board</span>
			</button>

			{#if onLoadPgn}
				<form
					onsubmit={(e) => {
						e.preventDefault();
						const val = loadInput.trim();
						if (!val) return;
						onLoadPgn(val);
						loadInput = '';
						open = false;
					}}
					class="space-y-1.5 border-t pt-2"
					style="border-color: var(--border-subtle);"
				>
					<label class="block text-[11px] font-semibold" style="color: var(--text-muted);">
						Load FEN / PGN
						<textarea
							rows={2}
							bind:value={loadInput}
							placeholder="Paste FEN or PGN..."
							class="mt-1 w-full rounded-md border px-2 py-1 font-mono text-[11px]"
							style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
						></textarea>
					</label>
					<button
						type="submit"
						class="bv-btn w-full rounded-md bg-[#185A3F] px-2.5 py-1 font-semibold text-[#FFFDF8] hover:bg-[#1F6E4E] cursor-pointer"
					>
						Load position
					</button>
				</form>
			{/if}
		</div>
	{/if}
</div>
