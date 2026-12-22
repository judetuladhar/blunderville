<script lang="ts">
	import { Copy, Download } from '@lucide/svelte';
	import type { EvalResponse } from '$lib/chess/evalClient';
	import { isValidBoardFen } from '$lib/chess/fen';
	import { exportLessonMarkdownFile, exportPgnFile } from '$lib/chess/lessonExport';
	import { createMoveTree } from '$lib/chess/moveTree';
	import { exportPgn, importPgn } from '$lib/chess/pgn';
	import type {
		ChessNode,
		EvalGlyph,
		MoveGlyph,
		MoveTreeState,
		NicheGlyph
	} from '$lib/chess/types';
	import EngineEvalPanel from '$lib/components/chess/EngineEvalPanel.svelte';
	import GlyphPickerBar from '$lib/components/chess/GlyphPickerBar.svelte';
	import MoveList from '$lib/components/chess/MoveList.svelte';
	import OpeningsPanel from '$lib/components/chess/OpeningsPanel.svelte';

	type AnalysisTab = 'moves' | 'annotate' | 'engine' | 'openings';

	let {
		tree,
		activeNode,
		showBoardBadges = $bindable(true),
		onTreeChange,
		onSelectNode,
		onPromoteVariation,
		onDeleteBranch,
		onSetMoveGlyph,
		onSetEvalGlyph,
		onSetNicheGlyph,
		onSetCommentLabel,
		onSetComment,
		onEvalUpdate,
		onPlayUci
	}: {
		tree: MoveTreeState;
		activeNode: ChessNode;
		showBoardBadges: boolean;
		onTreeChange: (next: MoveTreeState) => void;
		onSelectNode: (id: string) => void;
		onPromoteVariation: (id: string) => void;
		onDeleteBranch: (id: string) => void;
		onSetMoveGlyph: (g: MoveGlyph | undefined) => void;
		onSetEvalGlyph: (g: EvalGlyph | undefined) => void;
		onSetNicheGlyph: (g: NicheGlyph | undefined) => void;
		onSetCommentLabel: (label: string) => void;
		onSetComment: (comment: string) => void;
		onEvalUpdate: (evalData: EvalResponse | null, showArrows: boolean) => void;
		onPlayUci: (uci: string) => void;
	} = $props();

	let activeTab = $state<AnalysisTab>('moves');
	let ioInput = $state('');
	let ioStatus = $state('');

	function handleLoadFenOrPgn(): void {
		const raw = ioInput.trim();
		if (!raw) return;
		if (isValidBoardFen(raw)) {
			onTreeChange(createMoveTree(raw));
			ioStatus = 'Loaded FEN.';
			return;
		}
		onTreeChange(importPgn(raw));
		ioStatus = 'Imported PGN.';
	}

	async function copyText(text: string, label: string): Promise<void> {
		try {
			await navigator.clipboard.writeText(text);
			ioStatus = `Copied ${label}.`;
		} catch {
			ioStatus = `Copy ${label} failed.`;
		}
	}
</script>

<aside
	data-tour="analysis-tools"
	class="flex min-w-0 flex-col gap-3 rounded-lg border p-4 shadow-sm"
	style="background-color: var(--bg-card); border-color: var(--border-subtle); overflow-wrap: anywhere;"
>
	<div
		role="tablist"
		aria-label="Analysis tools"
		class="grid grid-cols-4 gap-1 rounded-md border p-1 text-xs"
		style="background-color: var(--bg-elevated); border-color: var(--border-subtle);"
	>
		{#each [
			['moves', 'Moves'],
			['annotate', 'Annotate'],
			['engine', 'Engine'],
			['openings', 'Openings']
		] as [tabKey, label] (tabKey)}
			<button
				type="button"
				role="tab"
				aria-selected={activeTab === tabKey}
				onclick={() => (activeTab = tabKey as AnalysisTab)}
				class="rounded-md px-2 py-1 font-semibold cursor-pointer"
				style={activeTab === tabKey
					? 'background-color: var(--bg-card); color: var(--text-primary); box-shadow: 0 1px 2px rgba(0,0,0,0.06);'
					: 'color: var(--text-muted);'}
			>
				{label}
			</button>
		{/each}
	</div>

	<div class="min-h-80 flex-1">
		{#if activeTab === 'moves'}
			<MoveList
				{tree}
				editable={true}
				{onSelectNode}
				{onPromoteVariation}
				{onDeleteBranch}
			/>
		{:else if activeTab === 'annotate'}
			<div class="space-y-3">
				<GlyphPickerBar
					disabled={activeNode.id === tree.rootId}
					moveGlyph={activeNode.glyph}
					evalGlyph={activeNode.evalGlyph}
					nicheGlyph={activeNode.nicheGlyph}
					{showBoardBadges}
					onMoveGlyph={onSetMoveGlyph}
					onEvalGlyph={onSetEvalGlyph}
					onNicheGlyph={onSetNicheGlyph}
					onToggleBoardBadges={() => (showBoardBadges = !showBoardBadges)}
				/>

				<div class="space-y-2 border-t pt-2.5" style="border-color: var(--border-subtle);">
					<input
						type="text"
						value={activeNode.commentLabel ?? ''}
						maxlength="64"
						placeholder="Optional label (e.g. Critical moment)"
						aria-label="Move comment label"
						oninput={(e) => onSetCommentLabel(e.currentTarget.value)}
						class="w-full rounded-md border px-2.5 py-1.5 text-xs"
						style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
					/>
					<textarea
						rows="3"
						value={activeNode.comment ?? ''}
						placeholder="Add inline move note..."
						aria-label="Move comment"
						oninput={(e) => onSetComment(e.currentTarget.value)}
						class="w-full resize-none rounded-md border p-2.5 text-xs"
						style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
					></textarea>
				</div>

				<div class="space-y-2 border-t pt-2.5" style="border-color: var(--border-subtle);">
					<div class="flex flex-wrap items-center justify-between gap-2">
						<span class="text-xs font-bold uppercase tracking-wide" style="color: var(--text-muted);">
							FEN / PGN
						</span>
						<div class="flex gap-1.5">
							<button
								type="button"
								onclick={() => copyText(activeNode.fen, 'FEN')}
								class="bv-btn inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] cursor-pointer"
								style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
							>
								<Copy class="h-3 w-3" aria-hidden="true" /><span>FEN</span>
							</button>
							<button
								type="button"
								onclick={() => copyText(exportPgn(tree), 'PGN')}
								class="bv-btn inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] cursor-pointer"
								style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
							>
								<Copy class="h-3 w-3" aria-hidden="true" /><span>PGN</span>
							</button>
							<button
								type="button"
								onclick={() => exportPgnFile(tree, 'blunderville-analysis')}
								class="bv-btn inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] cursor-pointer"
								style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
							>
								<Download class="h-3 w-3" aria-hidden="true" /><span>.pgn</span>
							</button>
							<button
								type="button"
								onclick={() =>
									exportLessonMarkdownFile({
										title: tree.headers?.event || 'Blunderville Analysis',
										chapters: [{ title: tree.headers?.chapterName || 'Analysis Board', moveTree: tree }],
										includeCoachNotes: false,
										filenameBase: 'blunderville-analysis'
									})}
								class="bv-btn inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] cursor-pointer"
								style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
							>
								<Download class="h-3 w-3" aria-hidden="true" /><span>.md</span>
							</button>
						</div>
					</div>
					<textarea
						rows="2"
						bind:value={ioInput}
						placeholder="Paste FEN or PGN to load into current board..."
						class="w-full rounded-md border p-2 font-mono text-[11px]"
						style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
					></textarea>
					<div class="flex items-center justify-between gap-2">
						<button
							type="button"
							onclick={handleLoadFenOrPgn}
							class="bv-btn rounded-md px-3 py-1 text-xs font-semibold text-[#FFFDF8] cursor-pointer"
							style="background-color: var(--accent-action);"
						>
							Load FEN / PGN
						</button>
						{#if ioStatus}
							<span class="text-xs" style="color: var(--text-muted);">{ioStatus}</span>
						{/if}
					</div>
				</div>
			</div>
		{:else if activeTab === 'engine'}
			<EngineEvalPanel fen={activeNode.fen} onBestLineChange={onEvalUpdate} />
		{:else}
			<OpeningsPanel fen={activeNode.fen} canPlayMove={true} {onPlayUci} />
		{/if}
	</div>
</aside>
