<script lang="ts">
	import { page } from '$app/state';
	import { ArrowLeft, BookOpen, Check, Compass, Copy, HelpCircle, LayoutDashboard, Mail } from '@lucide/svelte';
	import { CONTACT_EMAIL } from '$lib/config/site';
	import { tour } from '$lib/stores/tour.svelte';
	import { getTourStepsForPath } from '$lib/tour/steps';

	let open = $state(false);
	let showContact = $state(false);
	let copied = $state(false);
	let containerEl: HTMLDivElement | undefined = $state();

	let isDemoClassroom = $derived(page.url.pathname === '/demo');
	let isDemoDashboard = $derived(page.url.pathname === '/demo/dashboard');
	let aboutHref = $derived(
		isDemoClassroom
			? '/about?from=demo'
			: isDemoDashboard
				? '/about?from=demo-dashboard'
				: '/about'
	);
	let hasTour = $derived(getTourStepsForPath(page.url.pathname).length > 0);

	function handleWindowClick(event: MouseEvent): void {
		if (!open || !containerEl) return;
		if (!containerEl.contains(event.target as Node)) {
			open = false;
		}
	}

	function handleWindowKeydown(event: KeyboardEvent): void {
		if (open && event.key === 'Escape') {
			open = false;
		}
	}

	function startTour(): void {
		open = false;
		tour.start(page.url.pathname);
	}

	async function copyEmail(): Promise<void> {
		try {
			await navigator.clipboard.writeText(CONTACT_EMAIL);
			copied = true;
			setTimeout(() => (copied = false), 1800);
		} catch {
			copied = false;
		}
	}
</script>

<svelte:window onclick={handleWindowClick} onkeydown={handleWindowKeydown} />

<div bind:this={containerEl} class="relative">
	<button
		type="button"
		onclick={() => {
			open = !open;
			if (!open) showContact = false;
		}}
		aria-expanded={open}
		aria-haspopup="true"
		aria-label="Help, tour, and about Blunderville"
		title="Help & guide"
		class="bv-btn inline-flex h-8 w-8 items-center justify-center rounded-md border transition-colors cursor-pointer"
		style={open
			? 'background-color: var(--accent-brand); border-color: var(--accent-brand); color: #FFFDF8;'
			: 'background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);'}
	>
		<HelpCircle class="h-4 w-4" aria-hidden="true" />
	</button>

	{#if open}
		<div
			role="dialog"
			aria-label="Help menu"
			class="bv-popover-in absolute right-0 top-full z-50 mt-2 w-72 rounded-lg border p-2.5 shadow-xl"
			style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
		>
			<div class="space-y-1">
				{#if hasTour}
					<button
						type="button"
						onclick={startTour}
						class="flex w-full items-start gap-2.5 rounded-md px-2.5 py-2 text-left transition-colors hover:bg-[var(--bg-elevated)] cursor-pointer"
					>
						<Compass class="mt-0.5 h-4 w-4 shrink-0" style="color: var(--accent-action);" aria-hidden="true" />
						<div>
							<p class="text-xs font-semibold">Start Screen Tour</p>
							<p class="text-[11px]" style="color: var(--text-muted);">
								Walk through the controls on this page
							</p>
						</div>
					</button>
				{/if}

				{#if isDemoClassroom}
					<a
						href="/demo/dashboard"
						onclick={() => (open = false)}
						class="flex w-full items-start gap-2.5 rounded-md px-2.5 py-2 text-left transition-colors hover:bg-[var(--bg-elevated)]"
					>
						<LayoutDashboard class="mt-0.5 h-4 w-4 shrink-0" style="color: var(--accent-brand);" aria-hidden="true" />
						<div>
							<p class="text-xs font-semibold">View Demo Dashboard</p>
							<p class="text-[11px]" style="color: var(--text-muted);">
								Preview Coach Emily &amp; Student Adi dashboards
							</p>
						</div>
					</a>
				{:else if isDemoDashboard}
					<a
						href="/demo"
						onclick={() => (open = false)}
						class="flex w-full items-start gap-2.5 rounded-md px-2.5 py-2 text-left transition-colors hover:bg-[var(--bg-elevated)]"
					>
						<ArrowLeft class="mt-0.5 h-4 w-4 shrink-0" style="color: var(--accent-action);" aria-hidden="true" />
						<div>
							<p class="text-xs font-semibold">Back to Demo Classroom</p>
							<p class="text-[11px]" style="color: var(--text-muted);">
								Return to the interactive Opera Game board
							</p>
						</div>
					</a>
				{/if}

				<a
					href={aboutHref}
					onclick={() => (open = false)}
					class="flex w-full items-start gap-2.5 rounded-md px-2.5 py-2 text-left transition-colors hover:bg-[var(--bg-elevated)]"
				>
					<BookOpen class="mt-0.5 h-4 w-4 shrink-0" style="color: var(--accent-brand);" aria-hidden="true" />
					<div>
						<p class="text-xs font-semibold">About Blunderville</p>
						<p class="text-[11px]" style="color: var(--text-muted);">
							Design philosophy, Lichess roots, and roadmap
						</p>
					</div>
				</a>

				<button
					type="button"
					onclick={() => (showContact = !showContact)}
					class="flex w-full items-start gap-2.5 rounded-md px-2.5 py-2 text-left transition-colors hover:bg-[var(--bg-elevated)] cursor-pointer"
				>
					<Mail class="mt-0.5 h-4 w-4 shrink-0" style="color: var(--text-muted);" aria-hidden="true" />
					<div>
						<p class="text-xs font-semibold">Contact & Feedback</p>
						<p class="text-[11px]" style="color: var(--text-muted);">
							Report bugs, request features, or ask questions
						</p>
					</div>
				</button>
			</div>

			{#if showContact}
				<div
					class="mt-2 space-y-2 rounded-md border p-2.5 text-xs"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle);"
				>
					<p class="text-[11px] leading-relaxed" style="color: var(--text-muted);">
						Send bug reports, coaching feedback, or onboarding questions directly to:
					</p>
					<div class="flex items-center justify-between gap-2">
						<a
							href={`mailto:${CONTACT_EMAIL}`}
							class="truncate font-mono text-[11px] font-semibold underline"
							style="color: var(--accent-brand);"
						>
							{CONTACT_EMAIL}
						</a>
						<button
							type="button"
							onclick={copyEmail}
							class="bv-btn inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium cursor-pointer"
							style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
						>
							{#if copied}
								<Check class="h-3 w-3" style="color: var(--accent-action);" aria-hidden="true" />
								<span>Copied</span>
							{:else}
								<Copy class="h-3 w-3" aria-hidden="true" />
								<span>Copy</span>
							{/if}
						</button>
					</div>
				</div>
			{/if}
		</div>
	{/if}
</div>
