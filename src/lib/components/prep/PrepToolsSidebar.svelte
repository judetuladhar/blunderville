<script lang="ts">
	import { ChevronFirst, ChevronLast, ChevronLeft, ChevronRight, Copy, Download } from '@lucide/svelte';
	import { isValidBoardFen } from '$lib/chess/fen';
	import { exportLessonMarkdownFile, exportPgnFile } from '$lib/chess/lessonExport';
	import { createMoveTree, getActiveNode } from '$lib/chess/moveTree';
	import { exportPgn, importPgn } from '$lib/chess/pgn';
	import type { EvalGlyph, MoveGlyph, MoveTreeState, NicheGlyph } from '$lib/chess/types';
	import GlyphPickerBar from '$lib/components/chess/GlyphPickerBar.svelte';
	import MoveList from '$lib/components/chess/MoveList.svelte';

	let {
		tree,
		coachNotes,
		showBoardBadges = true,
		onToggleBoardBadges,
		onTreeChange,
		onStepStart,
		onStepBack,
		onStepForward,
		onStepEnd,
		onSelectNode,
		onPromoteVariation,
		onDeleteBranch,
		onSetGlyph,
		onSetEvalGlyph,
		onSetNicheGlyph,
		onSetCommentLabel,
		onSetComment,
		onCoachNotesChange
	}: {
		tree: MoveTreeState;
		coachNotes: string;
		showBoardBadges?: boolean;
		onToggleBoardBadges: () => void;
		onTreeChange: (nextTree: MoveTreeState) => void;
		onStepStart: () => void;
		onStepBack: () => void;
		onStepForward: () => void;
		onStepEnd: () => void;
		onSelectNode: (nodeId: string) => void;
		onPromoteVariation: (nodeId: string) => void;
		onDeleteBranch: (nodeId: string) => void;
		onSetGlyph: (glyph: MoveGlyph | undefined) => void;
		onSetEvalGlyph: (glyph: EvalGlyph | undefined) => void;
		onSetNicheGlyph: (glyph: NicheGlyph | undefined) => void;
		onSetCommentLabel: (label: string) => void;
		onSetComment: (comment: string) => void;
		onCoachNotesChange: (notes: string) => void;
	} = $props();

	let ioText = $state('');
	let ioStatus = $state('');
	let activeNode = $derived(getActiveNode(tree));

	function loadFenOrPgn(): void {
		const trimmed = ioText.trim();
		if (!trimmed) return;
		if (isValidBoardFen(trimmed) && !trimmed.includes('[')) {
			onTreeChange(createMoveTree(trimmed));
			ioStatus = 'Loaded FEN into chapter.';
			return;
		}
		onTreeChange(importPgn(trimmed));
		ioStatus = 'Imported PGN into chapter.';
	}

	async function copyText(text: string, label: string): Promise<void> {
		try {
			await navigator.clipboard.writeText(text);
			ioStatus = `Copied ${label}.`;
		} catch {
			ioStatus = `Could not copy ${label}.`;
		}
	}
</script>

<aside
	data-tour="prep-tools"
	class="min-w-0 space-y-4 rounded-lg border p-4 shadow-sm"
	style="background-color: var(--bg-card); border-color: var(--border-subtle);"
	aria-label="Chapter moves and notes"
>
	<div class="flex items-center justify-between gap-2">
		<h2 class="text-xs font-semibold uppercase tracking-wide" style="color: var(--text-muted);">
			Moves & Variations
		</h2>
		<div class="flex items-center gap-1">
			<button type="button" onclick={onStepStart} aria-label="Start position" class="bv-btn rounded-md border p-1.5 cursor-pointer" style="background-color: var(--bg-canvas); border-color: var(--border-subtle); color: var(--text-primary);"><ChevronFirst class="h-3.5 w-3.5" aria-hidden="true" /></button>
			<button type="button" onclick={onStepBack} aria-label="Previous move" class="bv-btn rounded-md border p-1.5 cursor-pointer" style="background-color: var(--bg-canvas); border-color: var(--border-subtle); color: var(--text-primary);"><ChevronLeft class="h-3.5 w-3.5" aria-hidden="true" /></button>
			<button type="button" onclick={onStepForward} aria-label="Next move" class="bv-btn rounded-md border p-1.5 cursor-pointer" style="background-color: var(--bg-canvas); border-color: var(--border-subtle); color: var(--text-primary);"><ChevronRight class="h-3.5 w-3.5" aria-hidden="true" /></button>
			<button type="button" onclick={onStepEnd} aria-label="End of mainline" class="bv-btn rounded-md border p-1.5 cursor-pointer" style="background-color: var(--bg-canvas); border-color: var(--border-subtle); color: var(--text-primary);"><ChevronLast class="h-3.5 w-3.5" aria-hidden="true" /></button>
		</div>
	</div>

	<div class="max-h-56 overflow-y-auto break-words pr-1">
		<MoveList {tree} {onSelectNode} {onPromoteVariation} {onDeleteBranch} />
	</div>

	<div class="space-y-2 border-t pt-3" style="border-color: var(--border-subtle);">
		<GlyphPickerBar
			disabled={activeNode.id === tree.rootId}
			moveGlyph={activeNode.glyph}
			evalGlyph={activeNode.evalGlyph}
			nicheGlyph={activeNode.nicheGlyph}
			{showBoardBadges}
			onMoveGlyph={onSetGlyph}
			onEvalGlyph={onSetEvalGlyph}
			onNicheGlyph={onSetNicheGlyph}
			{onToggleBoardBadges}
		/>

		<input
			type="text"
			maxlength="64"
			value={activeNode.commentLabel ?? ''}
			oninput={(e) => onSetCommentLabel((e.currentTarget as HTMLInputElement).value)}
			placeholder="Comment label (e.g. Critical moment)"
			aria-label="Comment label"
			class="w-full rounded-md border px-2.5 py-1 text-xs font-medium"
			style="background-color: var(--bg-canvas); border-color: var(--border-subtle); color: var(--text-primary);"
		/>

		<textarea
			rows="2"
			value={activeNode.comment ?? ''}
			oninput={(e) => onSetComment((e.currentTarget as HTMLTextAreaElement).value)}
			placeholder="Inline comment shown in move list..."
			aria-label="Move inline comment"
			class="w-full rounded-md border px-2.5 py-1.5 text-xs"
			style="background-color: var(--bg-canvas); border-color: var(--border-subtle); color: var(--text-primary);"
		></textarea>
	</div>

	<div class="space-y-1.5 border-t pt-3" style="border-color: var(--border-subtle);">
		<label for="prep-coach-notes" class="block text-xs font-semibold uppercase tracking-wide" style="color: var(--text-muted);">
			Private Coach Chapter Notes
		</label>
		<textarea
			id="prep-coach-notes"
			rows="2"
			value={coachNotes}
			oninput={(e) => onCoachNotesChange((e.currentTarget as HTMLTextAreaElement).value)}
			placeholder="Teaching prompts or questions to ask..."
			class="w-full rounded-md border px-2.5 py-1.5 text-xs"
			style="background-color: var(--bg-canvas); border-color: var(--border-subtle); color: var(--text-primary);"
		></textarea>
	</div>

	<div class="space-y-2 border-t pt-3" style="border-color: var(--border-subtle);">
		<div class="flex items-center justify-between gap-2">
			<span class="text-xs font-semibold uppercase tracking-wide" style="color: var(--text-muted);">FEN / PGN</span>
			<div class="flex flex-wrap gap-1.5">
				<button type="button" onclick={() => copyText(activeNode.fen, 'FEN')} class="bv-btn inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] cursor-pointer" style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"><Copy class="h-3 w-3" aria-hidden="true" /><span>FEN</span></button>
				<button type="button" onclick={() => copyText(exportPgn(tree), 'PGN')} class="bv-btn inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] cursor-pointer" style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"><Copy class="h-3 w-3" aria-hidden="true" /><span>PGN</span></button>
				<button type="button" onclick={() => exportPgnFile(tree, 'blunderville-prep')} class="bv-btn inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] cursor-pointer" style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"><Download class="h-3 w-3" aria-hidden="true" /><span>.pgn</span></button>
				<button
					type="button"
					onclick={() =>
						exportLessonMarkdownFile({
							title: tree.headers?.event || 'Blunderville Prep Chapter',
							chapters: [{ title: tree.headers?.chapterName || 'Prep Chapter', moveTree: tree, coachNotes }],
							includeCoachNotes: true,
							filenameBase: 'blunderville-prep'
						})}
					class="bv-btn inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] cursor-pointer"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
				><Download class="h-3 w-3" aria-hidden="true" /><span>.md</span></button>
			</div>
		</div>
		<textarea
			rows="2"
			bind:value={ioText}
			placeholder="Paste FEN or PGN to replace chapter..."
			aria-label="Chapter FEN or PGN import"
			class="w-full rounded-md border px-2.5 py-1 font-mono text-[11px]"
			style="background-color: var(--bg-canvas); border-color: var(--border-subtle); color: var(--text-primary);"
		></textarea>
		<div class="flex items-center justify-between gap-2">
			<button type="button" onclick={loadFenOrPgn} class="bv-btn rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer" style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);">
				Load into Chapter
			</button>
			{#if ioStatus}
				<span class="text-[11px]" style="color: var(--text-muted);">{ioStatus}</span>
			{/if}
		</div>
	</div>
</aside>
