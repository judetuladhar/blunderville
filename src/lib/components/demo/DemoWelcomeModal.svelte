<script lang="ts">
	import { BookOpen, Compass, LayoutDashboard, Play } from '@lucide/svelte';

	let {
		open,
		onStartGuided,
		onExplore
	}: {
		open: boolean;
		onStartGuided: () => void;
		onExplore: () => void;
	} = $props();
</script>

{#if open}
	<div class="fixed inset-0 z-50 flex items-center justify-center p-4">
		<button
			type="button"
			aria-label="Dismiss welcome prompt"
			onclick={onExplore}
			class="bv-backdrop-in fixed inset-0 bg-black/55 cursor-default"
		></button>
		<div
			role="dialog"
			aria-modal="true"
			aria-label="Welcome to the Blunderville Demo"
			tabindex="-1"
			onkeydown={(e) => e.key === 'Escape' && onExplore()}
			class="bv-modal-in relative z-10 w-full max-w-md space-y-4 rounded-lg border p-6 shadow-xl"
			style="background-color: var(--bg-card); border-color: var(--border-subtle);"
		>
			<div class="space-y-1.5">
				<span class="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide" style="color: var(--text-muted);">
					<span class="h-2 w-2 rounded-full" style="background-color: var(--accent-action);"></span>
					<span>Interactive Classroom Sandbox</span>
				</span>
				<h2 class="text-xl font-bold tracking-tight" style="color: var(--text-primary);">
					Welcome to Blunderville
				</h2>
				<p class="text-xs leading-relaxed" style="color: var(--text-muted);">
					Explore Morphy's 1858 Opera Game and the Wrong-Bishop Fortress. Switch between Coach and
					Student views, draw arrows, and test Stockfish evaluation with zero login required.
				</p>
			</div>

			<div class="space-y-2">
				<button
					type="button"
					onclick={onStartGuided}
					class="bv-btn flex w-full items-center justify-center gap-2 rounded-md px-4 py-2.5 text-xs font-bold text-[#FFFDF8] cursor-pointer"
					style="background-color: var(--accent-action);"
				>
					<Play class="h-3.5 w-3.5" aria-hidden="true" />
					<span>Start Guided Demo</span>
				</button>

				<a
					href="/demo/dashboard"
					class="bv-btn flex w-full items-center justify-center gap-2 rounded-md border px-4 py-2 text-xs font-semibold"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--accent-brand);"
				>
					<LayoutDashboard class="h-3.5 w-3.5" aria-hidden="true" />
					<span>View Demo Dashboard</span>
				</a>

				<a
					href="/about?from=demo"
					class="bv-btn flex w-full items-center justify-center gap-2 rounded-md border px-4 py-2 text-xs font-medium"
					style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-muted);"
				>
					<BookOpen class="h-3.5 w-3.5" aria-hidden="true" />
					<span>About Blunderville</span>
				</a>

				<button
					type="button"
					onclick={onExplore}
					class="bv-btn flex w-full items-center justify-center gap-2 rounded-md border px-4 py-2 text-xs font-semibold cursor-pointer"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
				>
					<Compass class="h-3.5 w-3.5" aria-hidden="true" />
					<span>Explore on My Own</span>
				</button>
			</div>
		</div>
	</div>
{/if}
