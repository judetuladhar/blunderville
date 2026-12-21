<script lang="ts">
	import { ArrowUpCircle, ChevronDown, ChevronRight, Eye, EyeOff, Trash2 } from '@lucide/svelte';
	import { getGlyphMeta, type GlyphMeta } from '$lib/chess/glyphs';
	import { pruneMoveTreeAfterActive } from '$lib/chess/moveTree';
	import { formatSan } from '$lib/chess/notation';
	import SanText from '$lib/components/chess/SanText.svelte';
	import type { ChessNode, MoveTreeCondenseMode, MoveTreeState } from '$lib/chess/types';
	import { preferences } from '$lib/stores/preferences.svelte';

	let {
		tree,
		editable = true,
		hideFutureMoves,
		initialCondenseMode = 'open',
		onSelectNode,
		onPromoteVariation,
		onDeleteBranch
	}: {
		tree: MoveTreeState;
		editable?: boolean;
		hideFutureMoves?: boolean;
		initialCondenseMode?: MoveTreeCondenseMode;
		onSelectNode: (nodeId: string) => void;
		onPromoteVariation?: (nodeId: string) => void;
		onDeleteBranch?: (nodeId: string) => void;
	} = $props();

	let userCondenseMode = $state<MoveTreeCondenseMode | null>(null);
	let condenseMode = $derived<MoveTreeCondenseMode>(userCondenseMode ?? initialCondenseMode);
	let toggledIds = $state<Record<string, boolean>>({});
	let hideFuture = $state(false);

	let effectiveHideFuture = $derived(hideFutureMoves ?? hideFuture);
	let pruned = $derived(
		effectiveHideFuture ? pruneMoveTreeAfterActive(tree) : { tree, hiddenFutureCount: 0 }
	);
	let displayTree = $derived(pruned.tree);

	let rootNode = $derived(displayTree.nodes[displayTree.rootId]);
	let activeNode = $derived(displayTree.nodes[displayTree.activeNodeId]);
	let canPromote = $derived.by(() => {
		if (!editable || !activeNode?.parentId) return false;
		const parent = displayTree.nodes[activeNode.parentId];
		return Boolean(parent && parent.childrenIds[0] !== activeNode.id);
	});

	function setGlobalMode(mode: MoveTreeCondenseMode): void {
		userCondenseMode = mode;
		toggledIds = {};
	}

	function toggleCommentOpen(nodeId: string): void {
		const currentlyOpen = isCommentExpanded(nodeId);
		toggledIds = { ...toggledIds, [nodeId]: !currentlyOpen };
	}

	function isCommentExpanded(nodeId: string): boolean {
		if (nodeId in toggledIds) {
			return toggledIds[nodeId];
		}
		return condenseMode === 'open';
	}

	function collectLine(startId: string): ChessNode[] {
		const line: ChessNode[] = [];
		let cursor: ChessNode | undefined = displayTree.nodes[startId];
		while (cursor) {
			line.push(cursor);
			const nextId: string | undefined = cursor.childrenIds[0];
			cursor = nextId ? displayTree.nodes[nextId] : undefined;
		}
		return line;
	}

	function movePrefix(ply: number, forceDots: boolean): string {
		const num = Math.ceil(ply / 2);
		if (ply % 2 === 1) return `${num}.`;
		return forceDots ? `${num}...` : '';
	}
</script>

{#snippet renderComment(node: ChessNode)}
	{#if node.comment || node.commentLabel}
		{#if condenseMode === 'closed' && !(node.id in toggledIds && toggledIds[node.id])}
			<!-- Hidden in Close All mode unless individually opened -->
		{:else if isCommentExpanded(node.id)}
			<span
				class="inline-flex max-w-full items-baseline gap-1 rounded-md border px-1.5 py-0.5 text-xs"
				style="background-color: var(--bg-canvas); border-color: var(--border-subtle); color: var(--text-muted); overflow-wrap: anywhere;"
			>
				<button
					type="button"
					onclick={() => toggleCommentOpen(node.id)}
					aria-label="Collapse comment"
					class="shrink-0 cursor-pointer"
				>
					<ChevronDown class="inline h-3 w-3" aria-hidden="true" />
				</button>
				<span class="min-w-0">
					{#if node.commentLabel}
						<strong class="mr-1" style="color: var(--text-primary);">{node.commentLabel}:</strong>
					{/if}
					{#if node.comment}
						<span class="italic">{node.comment}</span>
					{/if}
				</span>
			</span>
		{:else}
			<button
				type="button"
				onclick={() => toggleCommentOpen(node.id)}
				class="bv-btn inline-flex items-center gap-0.5 rounded-md border px-1.5 py-0.5 text-[11px] font-medium cursor-pointer"
				style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--accent-brand);"
			>
				<ChevronRight class="h-3 w-3" aria-hidden="true" />
				<span>{node.commentLabel || 'Note'}</span>
			</button>
		{/if}
	{/if}
{/snippet}

{#snippet glyphChip(meta: GlyphMeta, extraClass: string)}
	<span aria-label={meta.label} class={`group/glyph relative inline-flex ${extraClass}`}>
		{meta.symbol}
		<span
			role="tooltip"
			class="pointer-events-none absolute bottom-full left-1/2 z-40 mb-1 -translate-x-1/2 whitespace-nowrap rounded-md border px-1.5 py-0.5 text-[10px] font-medium opacity-0 shadow-sm transition-opacity duration-75 group-hover/glyph:opacity-100"
			style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
		>
			{meta.label}
		</span>
	</span>
{/snippet}

{#snippet renderBranch(startId: string, depth: number)}
	{@const nodes = collectLine(startId)}
	<div class={depth > 0 ? 'ml-3 border-l pl-2 text-xs' : 'text-sm'} style="border-color: var(--border-subtle); overflow-wrap: anywhere;">
		<div class="flex flex-wrap items-baseline gap-x-1 gap-y-1">
			{#each nodes as node, idx (node.id)}
				{@const parent = node.parentId ? displayTree.nodes[node.parentId] : undefined}
				{@const prevHadExtra = idx > 0 && (nodes[idx - 1].comment || nodes[idx - 1].commentLabel || (displayTree.nodes[nodes[idx - 1].parentId ?? '']?.childrenIds.length ?? 0) > 1)}
				{@const prefix = movePrefix(node.ply, idx === 0 || Boolean(prevHadExtra))}
				{@const isActive = node.id === displayTree.activeNodeId}
				{@const moveMeta = getGlyphMeta(node.glyph)}
				{@const evalMeta = getGlyphMeta(node.evalGlyph)}
				{@const nicheMeta = getGlyphMeta(node.nicheGlyph)}

				{#if prefix}
					<span class="select-none text-xs" style="color: var(--text-muted);">{prefix}</span>
				{/if}

				<button
					type="button"
					onclick={() => onSelectNode(node.id)}
					class="bv-btn inline-flex items-baseline gap-0.5 rounded-md px-1.5 py-0.5 font-medium cursor-pointer"
					style={isActive
						? 'background-color: var(--accent-action); color: #FFFDF8;'
						: 'color: var(--text-primary);'}
				>
					<span><SanText text={node.san ? formatSan(node.san, preferences.notationStyle, node.ply % 2 === 1 ? 'w' : 'b') : ''} /></span>
					{#if moveMeta}
						{@render glyphChip(moveMeta, 'font-bold')}
					{/if}
					{#if evalMeta}
						{@render glyphChip(evalMeta, 'text-xs opacity-90')}
					{/if}
					{#if nicheMeta}
						{@render glyphChip(nicheMeta, 'text-xs opacity-90')}
					{/if}
				</button>

				{@render renderComment(node)}

				{#if parent && parent.childrenIds[0] === node.id && parent.childrenIds.length > 1}
					<div class="my-1 w-full space-y-1">
						{#each parent.childrenIds.slice(1) as varId (varId)}
							{@render renderBranch(varId, depth + 1)}
						{/each}
					</div>
				{/if}
			{/each}
		</div>
	</div>
{/snippet}

<div class="flex flex-col gap-2.5">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<div class="flex flex-wrap items-center gap-1.5">
			<div
				role="group"
				aria-label="Comment display mode"
				class="inline-grid grid-cols-3 gap-0.5 rounded-md border p-0.5 text-[11px]"
				style="background-color: var(--bg-elevated); border-color: var(--border-subtle);"
			>
				{#each [['open', 'Open All'], ['labels', 'Labels Only'], ['closed', 'Close All']] as [modeKey, label] (modeKey)}
					<button
						type="button"
						onclick={() => setGlobalMode(modeKey as MoveTreeCondenseMode)}
						class="rounded-md px-2 py-0.5 font-medium cursor-pointer"
						style={condenseMode === modeKey
							? 'background-color: var(--bg-card); color: var(--text-primary);'
							: 'color: var(--text-muted);'}
					>
						{label}
					</button>
				{/each}
			</div>

			{#if hideFutureMoves === undefined}
				<button
					type="button"
					onclick={() => (hideFuture = !hideFuture)}
					aria-pressed={hideFuture}
					class="bv-btn inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium cursor-pointer"
					style={hideFuture
						? 'background-color: var(--accent-brand); border-color: var(--accent-brand); color: #FFFDF8;'
						: 'background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-muted);'}
				>
					{#if hideFuture}
						<EyeOff class="h-3 w-3" aria-hidden="true" />
					{:else}
						<Eye class="h-3 w-3" aria-hidden="true" />
					{/if}
					<span>Hide Future</span>
				</button>
			{/if}
		</div>

		{#if editable && activeNode && activeNode.id !== displayTree.rootId}
			<div class="flex items-center gap-1">
				{#if canPromote && onPromoteVariation}
					<button type="button" onclick={() => onPromoteVariation(activeNode.id)} class="bv-btn inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium cursor-pointer" style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);">
						<ArrowUpCircle class="h-3 w-3" aria-hidden="true" /><span>Promote</span>
					</button>
				{/if}
				{#if onDeleteBranch}
					<button type="button" onclick={() => onDeleteBranch(activeNode.id)} class="bv-btn inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium cursor-pointer" style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);">
						<Trash2 class="h-3 w-3" aria-hidden="true" /><span>Delete</span>
					</button>
				{/if}
			</div>
		{/if}
	</div>

	{#if rootNode && (rootNode.comment || rootNode.commentLabel)}
		<div>{@render renderComment(rootNode)}</div>
	{/if}

	{#if rootNode && rootNode.childrenIds[0]}
		{@render renderBranch(rootNode.childrenIds[0], 0)}
	{:else}
		<p class="text-sm" style="color: var(--text-muted);">Play moves on the board to build variations.</p>
	{/if}

	{#if effectiveHideFuture && pruned.hiddenFutureCount > 0}
		<div
			class="inline-flex w-fit items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium"
			style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-muted);"
		>
			<EyeOff class="h-3 w-3" aria-hidden="true" />
			<span>Future moves hidden</span>
		</div>
	{/if}
</div>
