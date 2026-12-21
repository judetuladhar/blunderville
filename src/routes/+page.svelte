<script lang="ts">
	import { Play } from '@lucide/svelte';
	import ArchedWordmark from '$lib/components/brand/ArchedWordmark.svelte';
	import SmileyBackdrop from '$lib/components/brand/SmileyBackdrop.svelte';
	import EntryCard, { type EntryFormState } from '$lib/components/landing/EntryCard.svelte';
	import LandingCornerCards from '$lib/components/landing/LandingCornerCards.svelte';
	import ThemeToggle from '$lib/components/ui/ThemeToggle.svelte';

	let { form }: { form: EntryFormState | null } = $props();
</script>

<div class="relative min-h-screen overflow-x-clip px-4 py-5 sm:px-8 lg:px-12">
	<SmileyBackdrop />

	<div class="relative z-10 mx-auto flex min-h-[calc(100vh-2.5rem)] max-w-[92rem] flex-col">
		<header class="flex justify-end">
			<ThemeToggle />
		</header>

		<main class="mt-4 flex flex-1 flex-col justify-center lg:mt-2">
			<div class="grid w-full grid-cols-1 gap-8 lg:grid-cols-[minmax(0,26rem)_1fr] lg:items-start">
				<div class="mx-auto flex w-full max-w-[26rem] flex-col items-center lg:mx-0 lg:ml-6 xl:ml-14 lg:pt-8">
					<ArchedWordmark class="mb-3" />
					<EntryCard {form} />

					<div
						class="mt-4 flex flex-col items-center gap-1 rounded-lg border px-4 py-2.5 text-center shadow-sm"
						style="background-color: var(--bg-card); border-color: var(--border-subtle);"
					>
						<a
							href="/demo"
							class="bv-btn inline-flex items-center gap-1.5 rounded-md border px-3.5 py-1.5 text-xs font-semibold shadow-sm"
							style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
						>
							<Play class="h-3.5 w-3.5" style="color: var(--accent-action);" aria-hidden="true" />
							<span>Try Interactive Demo</span>
						</a>
						<span class="text-[11px]" style="color: var(--text-muted);">
							Explore Coach and Student controls with no login required
						</span>
					</div>
				</div>

				<LandingCornerCards />
			</div>
		</main>
	</div>
</div>
