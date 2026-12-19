<script lang="ts">
	import { ArrowUpCircle, Trash2 } from '@lucide/svelte';
	import type { ChessNode, MoveTreeState } from '$lib/chess/types';

	let {
		tree,
		editable = true,
		onSelectNode,
		onPromoteVariation,
		onDeleteBranch
	}: {
		tree: MoveTreeState;
		editable?: boolean;
		onSelectNode: (nodeId: string) => void;
		onPromoteVariation?: (nodeId: string) => void;
		onDeleteBranch?: (nodeId: string) => void;
	} = $props();

	let rootNode = $derived(tree.nodes[tree.rootId]);
	let activeNode = $derived(tree.nodes[tree.activeNodeId]);
	let canPromote = $derived.by(() => {
		if (!editable || !activeNode?.parentId) return false;
		const parent = tree.nodes[activeNode.parentId];
		return Boolean(parent && parent.childrenIds[0] !== activeNode.id);
	});

	function collectLine(startId: string): ChessNode[] {
		const line: ChessNode[] = [];
		let cursor: ChessNode | undefined = tree.nodes[startId];
		while (cursor) {
			line.push(cursor);
			const nextId: string | undefined = cursor.childrenIds[0];
			cursor = nextId ? tree.nodes[nextId] : undefined;
		}
		return line;
	}

	function movePrefix(ply: number, forceDots: boolean): string {
		const num = Math.ceil(ply / 2);
		if (ply % 2 === 1) return `${num}.`;
		return forceDots ? `${num}...` : '';
	}
</script>

{#snippet renderBranch(startId: string, depth: number)}
	{@const nodes = collectLine(startId)}
	<div class={depth > 0 ? 'ml-3 border-l pl-2 text-xs' : 'text-sm'} style="border-color: var(--border-subtle);">
		<div class="flex flex-wrap items-baseline gap-x-1 gap-y-1">
			{#each nodes as node, idx (node.id)}
				{@const parent = node.parentId ? tree.nodes[node.parentId] : undefined}
				{@const prevHadExtra = idx > 0 && (nodes[idx - 1].comment || (tree.nodes[nodes[idx - 1].parentId ?? '']?.childrenIds.length ?? 0) > 1)}
				{@const prefix = movePrefix(node.ply, idx === 0 || Boolean(prevHadExtra))}
				{@const isActive = node.id === tree.activeNodeId}

				{#if prefix}
					<span class="select-none text-xs" style="color: var(--text-muted);">{prefix}</span>
				{/if}

				<button
					type="button"
					onclick={() => onSelectNode(node.id)}
					class="bv-btn rounded-md px-1.5 py-0.5 font-medium cursor-pointer"
					style={isActive
						? 'background-color: var(--accent-action); color: #FFFDF8;'
						: 'color: var(--text-primary);'}
				>
					{node.san}{node.glyph ?? ''}
				</button>

				{#if node.comment}
					<span class="italic" style="color: var(--text-muted);">{`{${node.comment}}`}</span>
				{/if}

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

<div class="flex flex-col gap-3">
	{#if editable && activeNode && activeNode.id !== tree.rootId}
		<div class="flex flex-wrap items-center justify-end gap-1.5">
			{#if canPromote && onPromoteVariation}
				<button
					type="button"
					onclick={() => onPromoteVariation(activeNode.id)}
					class="bv-btn inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-medium cursor-pointer"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
				>
					<ArrowUpCircle class="h-3.5 w-3.5" aria-hidden="true" />
					<span>Promote</span>
				</button>
			{/if}
			{#if onDeleteBranch}
				<button
					type="button"
					onclick={() => onDeleteBranch(activeNode.id)}
					class="bv-btn inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-medium cursor-pointer"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
				>
					<Trash2 class="h-3.5 w-3.5" aria-hidden="true" />
					<span>Delete Branch</span>
				</button>
			{/if}
		</div>
	{/if}

	{#if rootNode?.comment}
		<p class="text-xs italic" style="color: var(--text-muted);">{rootNode.comment}</p>
	{/if}

	{#if rootNode && rootNode.childrenIds[0]}
		{@render renderBranch(rootNode.childrenIds[0], 0)}
	{:else}
		<p class="text-sm" style="color: var(--text-muted);">
			Play moves on the board to build variations.
		</p>
	{/if}
</div>
