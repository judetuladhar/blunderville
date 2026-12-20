<script lang="ts">
	import { page } from '$app/state';
	import { ChevronLeft, ChevronRight, X } from '@lucide/svelte';
	import { tour } from '$lib/stores/tour.svelte';

	interface RectBox {
		top: number;
		left: number;
		width: number;
		height: number;
	}

	let rect = $state<RectBox | null>(null);
	let lastPath = $state(page.url.pathname);
	let lastScrolledStepId = $state<string | null>(null);

	function measureTarget(shouldScroll: boolean): void {
		if (!tour.active || !tour.currentStep || typeof document === 'undefined') {
			rect = null;
			return;
		}
		const el = document.querySelector(tour.currentStep.selector);
		if (!el || el.getClientRects().length === 0) {
			rect = null;
			return;
		}
		if (shouldScroll) {
			el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
		}
		const box = el.getBoundingClientRect();
		const pad = 8;
		rect = {
			top: Math.max(4, box.top - pad),
			left: Math.max(4, box.left - pad),
			width: Math.max(24, box.width + pad * 2),
			height: Math.max(24, box.height + pad * 2)
		};
	}

	$effect(() => {
		const currentPath = page.url.pathname;
		if (currentPath !== lastPath) {
			lastPath = currentPath;
			if (tour.active) tour.close();
		}
	});

	$effect(() => {
		if (!tour.active || !tour.currentStep) {
			rect = null;
			lastScrolledStepId = null;
			return;
		}
		const stepId = tour.currentStep.id;
		const shouldScroll = stepId !== lastScrolledStepId;
		lastScrolledStepId = stepId;
		measureTarget(shouldScroll);

		const el = document.querySelector(tour.currentStep.selector);
		const onUpdate = () => measureTarget(false);
		let observer: ResizeObserver | null = null;
		if (el && typeof ResizeObserver !== 'undefined') {
			observer = new ResizeObserver(onUpdate);
			observer.observe(el);
		}
		window.addEventListener('resize', onUpdate);
		window.addEventListener('scroll', onUpdate, true);

		return () => {
			observer?.disconnect();
			window.removeEventListener('resize', onUpdate);
			window.removeEventListener('scroll', onUpdate, true);
		};
	});

	const cardStyle = $derived.by(() => {
		if (typeof window === 'undefined' || !rect) {
			return 'top: 50%; left: 50%; transform: translate(-50%, -50%);';
		}
		const vw = window.innerWidth;
		const vh = window.innerHeight;
		const cardWidth = Math.min(340, vw - 24);
		const estHeight = 200;
		const gap = 14;
		const preferred = tour.currentStep?.placement ?? 'auto';

		const spaceBelow = vh - (rect.top + rect.height) - gap;
		const spaceAbove = rect.top - gap;
		const spaceRight = vw - (rect.left + rect.width) - gap;
		const spaceLeft = rect.left - gap;

		let top = rect.top + rect.height + gap;
		let left = rect.left + rect.width / 2 - cardWidth / 2;

		if ((preferred === 'right' || preferred === 'auto') && spaceRight >= cardWidth + 12 && preferred === 'right') {
			left = rect.left + rect.width + gap;
			top = rect.top;
		} else if (preferred === 'left' && spaceLeft >= cardWidth + 12) {
			left = rect.left - cardWidth - gap;
			top = rect.top;
		} else if (preferred === 'top' && spaceAbove >= estHeight) {
			top = rect.top - estHeight - gap;
		} else if (preferred === 'bottom' && spaceBelow >= estHeight) {
			top = rect.top + rect.height + gap;
		} else if (spaceBelow >= estHeight) {
			top = rect.top + rect.height + gap;
		} else if (spaceAbove >= estHeight) {
			top = rect.top - estHeight - gap;
		} else if (spaceRight >= cardWidth + 12) {
			left = rect.left + rect.width + gap;
			top = rect.top;
		} else if (spaceLeft >= cardWidth + 12) {
			left = rect.left - cardWidth - gap;
			top = rect.top;
		} else {
			top = Math.max(12, vh - estHeight - 16);
		}

		const clampedLeft = Math.max(12, Math.min(vw - cardWidth - 12, left));
		const clampedTop = Math.max(12, Math.min(vh - estHeight - 12, top));
		return `top: ${Math.round(clampedTop)}px; left: ${Math.round(clampedLeft)}px; width: ${Math.round(cardWidth)}px;`;
	});

	function handleKeydown(event: KeyboardEvent): void {
		if (!tour.active) return;
		if (event.key === 'Escape') {
			event.preventDefault();
			tour.close();
		} else if (event.key === 'ArrowRight' || event.key === 'Enter') {
			event.preventDefault();
			tour.next();
		} else if (event.key === 'ArrowLeft') {
			event.preventDefault();
			tour.prev();
		}
	}
</script>

<svelte:window onkeydown={handleKeydown} />

{#if tour.active && tour.currentStep}
	<div
		class="fixed inset-0 z-[60]"
		role="presentation"
		onclick={() => tour.close()}
		style={rect ? 'background: transparent;' : 'background: rgba(15, 12, 24, 0.62);'}
	></div>

	{#if rect}
		<div
			aria-hidden="true"
			class="pointer-events-none fixed z-[61] rounded-lg transition-all duration-200"
			style={`top: ${rect.top}px; left: ${rect.left}px; width: ${rect.width}px; height: ${rect.height}px; box-shadow: 0 0 0 9999px rgba(15, 12, 24, 0.62); border: 2px solid var(--accent-brand);`}
		></div>
	{/if}

	<div
		role="dialog"
		aria-modal="true"
		aria-labelledby="bv-tour-title"
		class="fixed z-[62] rounded-lg border p-4 shadow-xl"
		style={`${cardStyle} background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);`}
	>
		<div class="flex items-start justify-between gap-2">
			<span class="text-[11px] font-bold uppercase tracking-wider" style="color: var(--accent-brand);">
				Step {tour.index + 1} of {tour.steps.length}
			</span>
			<button
				type="button"
				onclick={() => tour.close()}
				aria-label="Close tour"
				class="rounded-md p-1 transition-colors hover:bg-[var(--bg-elevated)] cursor-pointer"
				style="color: var(--text-muted);"
			>
				<X class="h-4 w-4" aria-hidden="true" />
			</button>
		</div>

		<h2 id="bv-tour-title" class="mt-1 text-base font-bold" style="color: var(--text-primary);">
			{tour.currentStep.title}
		</h2>
		<p class="mt-1.5 text-xs leading-relaxed" style="color: var(--text-muted);">
			{tour.currentStep.body}
		</p>

		<div class="mt-4 flex items-center justify-between gap-2">
			<button
				type="button"
				onclick={() => tour.close()}
				class="rounded-md px-2 py-1 text-xs font-medium hover:underline cursor-pointer"
				style="color: var(--text-muted);"
			>
				Skip
			</button>

			<div class="flex items-center gap-1.5">
				<button
					type="button"
					disabled={tour.index === 0}
					onclick={() => tour.prev()}
					class="bv-btn inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium disabled:opacity-40 cursor-pointer disabled:cursor-default"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
				>
					<ChevronLeft class="h-3.5 w-3.5" aria-hidden="true" />
					<span>Back</span>
				</button>
				<button
					type="button"
					onclick={() => tour.next()}
					class="bv-btn inline-flex items-center gap-1 rounded-md px-3 py-1 text-xs font-semibold text-[#FFFDF8] cursor-pointer"
					style="background-color: var(--accent-action);"
				>
					<span>{tour.index + 1 >= tour.steps.length ? 'Done' : 'Next'}</span>
					{#if tour.index + 1 < tour.steps.length}
						<ChevronRight class="h-3.5 w-3.5" aria-hidden="true" />
					{/if}
				</button>
			</div>
		</div>
	</div>
{/if}
