<script lang="ts">
	import ArchedWordmark from '$lib/components/brand/ArchedWordmark.svelte';
	import EntryCard, { type EntryFormState } from '$lib/components/landing/EntryCard.svelte';
	import LandingCornerCards from '$lib/components/landing/LandingCornerCards.svelte';
	import ThemeToggle from '$lib/components/ui/ThemeToggle.svelte';

	let { form }: { form: EntryFormState | null } = $props();
</script>

<div class="flex min-h-screen flex-col px-4 py-5 sm:px-6 lg:px-0">
	<header class="flex justify-end lg:px-8">
		<ThemeToggle />
	</header>

	<main class="mt-4 grid flex-1 grid-cols-1 gap-8 lg:mt-2 lg:grid-cols-[1fr_460px] lg:gap-0 lg:pr-8">
		<div class="flex w-full items-center justify-center px-4">
			<div class="flex w-full max-w-[26rem] flex-col items-center">
				<span
					aria-hidden="true"
					class="-mb-2 font-mono text-2xl font-extrabold select-none"
					style="color: var(--accent-brand);"
				>
					:)
				</span>
				<ArchedWordmark class="mb-3" />
				<EntryCard {form} />
			</div>
		</div>

		<div class="lg:self-start">
			<LandingCornerCards />
		</div>
	</main>
</div>
