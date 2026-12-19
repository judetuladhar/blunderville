<script lang="ts">
	import {
		ChevronFirst,
		ChevronLast,
		ChevronLeft,
		ChevronRight,
		Copy,
		Eraser,
		FlipVertical2,
		Pencil
	} from '@lucide/svelte';
	import { isEditableEventTarget } from '$lib/chess/boardGeometry';
	import {
		clearBoardFen,
		isValidBoardFen,
		movePieceFreeEdit,
		parseFenTurn,
		placePieceOnFen,
		removePieceFromFen,
		setFenTurn
	} from '$lib/chess/fen';
	import {
		createMoveTree,
		deleteNodeBranch,
		getActiveNode,
		getLastMoveSquares,
		needsPromotion,
		playMoveOnTree,
		promoteVariation,
		selectNode,
		setNodeAnnotations,
		setNodeComment,
		setNodeGlyph,
		stepBackward,
		stepForwardMainline,
		stepToEnd,
		stepToStart
	} from '$lib/chess/moveTree';
	import { exportPgn, importPgn } from '$lib/chess/pgn';
	import {
		EMPTY_ANNOTATIONS,
		STARTING_FEN,
		type BoardAnnotations,
		type Color,
		type FreeEditBrush,
		type MoveGlyph,
		type PromotionPiece
	} from '$lib/chess/types';
	import Chessboard from '$lib/components/chess/Chessboard.svelte';
	import FreeEditPalette from '$lib/components/chess/FreeEditPalette.svelte';
	import MoveList from '$lib/components/chess/MoveList.svelte';
	import PromotionModal from '$lib/components/chess/PromotionModal.svelte';
	import PageShellHeader from '$lib/components/layout/PageShellHeader.svelte';

	const GLYPHS: MoveGlyph[] = ['!', '?', '!!', '??', '!?', '?!'];

	let tree = $state(createMoveTree());
	let orientation = $state<Color>('w');
	let freeEditMode = $state(false);
	let freeEditBrush = $state<FreeEditBrush>(null);
	let pendingPromo = $state<{ from: string; to: string; color: Color } | null>(null);

	let ioInput = $state('');
	let ioStatus = $state('');

	let activeNode = $derived(getActiveNode(tree));
	let lastMove = $derived(getLastMoveSquares(tree));
	let activeAnnotations = $derived(activeNode.annotations ?? EMPTY_ANNOTATIONS);
	let currentTurn = $derived(parseFenTurn(activeNode.fen));

	function handleMove(from: string, to: string): void {
		if (needsPromotion(activeNode.fen, from, to)) {
			pendingPromo = { from, to, color: currentTurn };
			return;
		}
		const played = playMoveOnTree(tree, from, to);
		if (played) {
			tree = played.tree;
		}
	}

	function handlePromotionSelect(piece: PromotionPiece): void {
		if (!pendingPromo) return;
		const played = playMoveOnTree(tree, pendingPromo.from, pendingPromo.to, piece);
		pendingPromo = null;
		if (played) {
			tree = played.tree;
		}
	}

	function applyFreeEditFen(nextFen: string): void {
		tree = createMoveTree(nextFen);
	}

	function handleFreeEditDrop(from: string, to: string): void {
		applyFreeEditFen(movePieceFreeEdit(activeNode.fen, from, to));
	}

	function handleFreeEditSquareClick(square: string): void {
		if (freeEditBrush === 'erase') {
			applyFreeEditFen(removePieceFromFen(activeNode.fen, square));
			return;
		}
		if (freeEditBrush) {
			applyFreeEditFen(placePieceOnFen(activeNode.fen, square, freeEditBrush));
		}
	}

	function handleAnnotationsChange(next: BoardAnnotations): void {
		tree = setNodeAnnotations(tree, activeNode.id, next);
	}

	function handleCommentInput(event: Event): void {
		const value = (event.currentTarget as HTMLTextAreaElement).value;
		tree = setNodeComment(tree, activeNode.id, value);
	}

	function handleLoadIo(): void {
		const trimmed = ioInput.trim();
		if (!trimmed) return;
		if (isValidBoardFen(trimmed) && !trimmed.includes('[')) {
			tree = createMoveTree(trimmed);
			ioStatus = 'Loaded FEN position.';
			return;
		}
		tree = importPgn(trimmed);
		ioStatus = 'Imported PGN move tree.';
	}

	async function copyText(text: string, label: string): Promise<void> {
		try {
			await navigator.clipboard.writeText(text);
			ioStatus = `Copied ${label}.`;
		} catch {
			ioStatus = `Could not copy ${label}.`;
		}
	}

	function handleKeydown(event: KeyboardEvent): void {
		if (isEditableEventTarget(event.target) || event.metaKey || event.ctrlKey || event.altKey) {
			return;
		}
		if (event.key === 'f' || event.key === 'F') {
			event.preventDefault();
			orientation = orientation === 'w' ? 'b' : 'w';
			return;
		}
		if (event.key === 'ArrowLeft') {
			event.preventDefault();
			tree = stepBackward(tree);
		} else if (event.key === 'ArrowRight') {
			event.preventDefault();
			tree = stepForwardMainline(tree);
		} else if (event.key === 'Home') {
			event.preventDefault();
			tree = stepToStart(tree);
		} else if (event.key === 'End') {
			event.preventDefault();
			tree = stepToEnd(tree);
		}
	}
</script>

<svelte:window onkeydown={handleKeydown} />

<div class="min-h-screen px-4 py-5 sm:px-6">
	<PageShellHeader title="Analysis Board" subtitle="Interactive chess workspace" />

	<main class="mx-auto mt-6 grid max-w-6xl grid-cols-1 gap-6 lg:grid-cols-[minmax(0,540px)_1fr]">
		<div class="space-y-3">
			<div class="relative">
				<Chessboard
					fen={activeNode.fen}
					{orientation}
					{lastMove}
					annotations={activeAnnotations}
					{freeEditMode}
					{freeEditBrush}
					onMove={handleMove}
					onFreeEditDrop={handleFreeEditDrop}
					onFreeEditSquareClick={handleFreeEditSquareClick}
					onAnnotationsChange={handleAnnotationsChange}
				/>
				{#if pendingPromo}
					<PromotionModal
						color={pendingPromo.color}
						targetSquare={pendingPromo.to}
						{orientation}
						onSelect={handlePromotionSelect}
						onCancel={() => (pendingPromo = null)}
					/>
				{/if}
			</div>

			<div class="flex flex-wrap items-center justify-between gap-2">
				<div class="flex items-center gap-1">
					<button type="button" onclick={() => (tree = stepToStart(tree))} aria-label="Start position" class="bv-btn rounded-md border p-2 cursor-pointer" style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"><ChevronFirst class="h-4 w-4" aria-hidden="true" /></button>
					<button type="button" onclick={() => (tree = stepBackward(tree))} aria-label="Previous move" class="bv-btn rounded-md border p-2 cursor-pointer" style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"><ChevronLeft class="h-4 w-4" aria-hidden="true" /></button>
					<button type="button" onclick={() => (tree = stepForwardMainline(tree))} aria-label="Next move" class="bv-btn rounded-md border p-2 cursor-pointer" style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"><ChevronRight class="h-4 w-4" aria-hidden="true" /></button>
					<button type="button" onclick={() => (tree = stepToEnd(tree))} aria-label="End of mainline" class="bv-btn rounded-md border p-2 cursor-pointer" style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"><ChevronLast class="h-4 w-4" aria-hidden="true" /></button>
				</div>

				<div class="flex flex-wrap items-center gap-2">
					<button
						type="button"
						onclick={() => (orientation = orientation === 'w' ? 'b' : 'w')}
						class="bv-btn inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium cursor-pointer"
						style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
					>
						<FlipVertical2 class="h-3.5 w-3.5" aria-hidden="true" />
						<span>Flip (F)</span>
					</button>

					<button
						type="button"
						onclick={() => handleAnnotationsChange(EMPTY_ANNOTATIONS)}
						class="bv-btn inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium cursor-pointer"
						style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
					>
						<Eraser class="h-3.5 w-3.5" aria-hidden="true" />
						<span>Clear Arrows</span>
					</button>

					<button
						type="button"
						onclick={() => (freeEditMode = !freeEditMode)}
						class="bv-btn inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium cursor-pointer"
						style={freeEditMode
							? 'background-color: var(--accent-action); border-color: var(--accent-action); color: #FFFDF8;'
							: 'background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);'}
					>
						<Pencil class="h-3.5 w-3.5" aria-hidden="true" />
						<span>Free Edit</span>
					</button>
				</div>
			</div>
		</div>

		<div class="space-y-4">
			{#if freeEditMode}
				<FreeEditPalette
					brush={freeEditBrush}
					turn={currentTurn}
					onSelectBrush={(next) => (freeEditBrush = next)}
					onTurnChange={(t) => applyFreeEditFen(setFenTurn(activeNode.fen, t))}
					onResetStart={() => applyFreeEditFen(STARTING_FEN)}
					onClearBoard={() => applyFreeEditFen(clearBoardFen(currentTurn))}
				/>
			{/if}

			<section class="rounded-lg border p-4 shadow-sm" style="background-color: var(--bg-card); border-color: var(--border-subtle);">
				<h2 class="text-sm font-semibold" style="color: var(--text-primary);">Move Tree</h2>
				<div class="mt-3 max-h-64 overflow-y-auto pr-1">
					<MoveList
						{tree}
						onSelectNode={(id) => (tree = selectNode(tree, id))}
						onPromoteVariation={(id) => (tree = promoteVariation(tree, id))}
						onDeleteBranch={(id) => (tree = deleteNodeBranch(tree, id))}
					/>
				</div>
			</section>

			<section class="rounded-lg border p-4 shadow-sm space-y-3" style="background-color: var(--bg-card); border-color: var(--border-subtle);">
				<div class="flex flex-wrap items-center justify-between gap-2">
					<span class="text-xs font-semibold uppercase tracking-wide" style="color: var(--text-muted);">
						Annotation
					</span>
					{#if activeNode.id !== tree.rootId}
						<div class="flex gap-1">
							{#each GLYPHS as g (g)}
								<button
									type="button"
									onclick={() => (tree = setNodeGlyph(tree, activeNode.id, activeNode.glyph === g ? undefined : g))}
									class="bv-btn rounded-md border px-2 py-0.5 text-xs font-semibold cursor-pointer"
									style={activeNode.glyph === g
										? 'background-color: var(--accent-brand); border-color: var(--accent-brand); color: #FFFDF8;'
										: 'background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);'}
								>
									{g}
								</button>
							{/each}
						</div>
					{/if}
				</div>

				<textarea
					rows="2"
					value={activeNode.comment ?? ''}
					oninput={handleCommentInput}
					placeholder="Add an inline comment for this position..."
					aria-label="Move comment"
					class="w-full rounded-md border px-3 py-2 text-sm"
					style="background-color: var(--bg-canvas); border-color: var(--border-subtle); color: var(--text-primary);"
				></textarea>
			</section>

			<section class="rounded-lg border p-4 shadow-sm space-y-2.5" style="background-color: var(--bg-card); border-color: var(--border-subtle);">
				<div class="flex flex-wrap items-center justify-between gap-2">
					<span class="text-xs font-semibold uppercase tracking-wide" style="color: var(--text-muted);">FEN / PGN</span>
					<div class="flex gap-2">
						<button type="button" onclick={() => copyText(activeNode.fen, 'FEN')} class="bv-btn inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs cursor-pointer" style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"><Copy class="h-3 w-3" aria-hidden="true" /><span>Copy FEN</span></button>
						<button type="button" onclick={() => copyText(exportPgn(tree), 'PGN')} class="bv-btn inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs cursor-pointer" style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"><Copy class="h-3 w-3" aria-hidden="true" /><span>Copy PGN</span></button>
					</div>
				</div>
				<textarea
					rows="2"
					bind:value={ioInput}
					placeholder="Paste FEN or PGN to load..."
					aria-label="FEN or PGN input"
					class="w-full rounded-md border px-3 py-1.5 font-mono text-xs"
					style="background-color: var(--bg-canvas); border-color: var(--border-subtle); color: var(--text-primary);"
				></textarea>
				<div class="flex items-center justify-between gap-2">
					<button type="button" onclick={handleLoadIo} class="bv-btn rounded-md px-3 py-1.5 text-xs font-semibold text-[#FFFDF8] cursor-pointer" style="background-color: var(--accent-action);">Load FEN / PGN</button>
					{#if ioStatus}
						<span class="text-xs" style="color: var(--text-muted);">{ioStatus}</span>
					{/if}
				</div>
			</section>
		</div>
	</main>
</div>
