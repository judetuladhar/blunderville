<script lang="ts">
	import ArchedWordmark from '$lib/components/brand/ArchedWordmark.svelte';
	import BrandSmiley from '$lib/components/brand/BrandSmiley.svelte';
	import EntryCard, { type EntryFormState } from '$lib/components/landing/EntryCard.svelte';
	import LandingCornerCards from '$lib/components/landing/LandingCornerCards.svelte';
	import ThemeToggle from '$lib/components/ui/ThemeToggle.svelte';

	let { form }: { form: EntryFormState | null } = $props();
</script>

<div class="relative flex min-h-screen flex-col overflow-x-clip px-4 py-5 sm:px-6 lg:px-0">
	<div aria-hidden="true" class="pointer-events-none fixed inset-0 z-0 overflow-hidden">
		<div
			class="absolute -left-24 top-1/4 h-[28rem] w-[28rem] rounded-full opacity-40 blur-3xl"
			style="background: radial-gradient(circle, color-mix(in srgb, var(--accent-brand) 16%, transparent), transparent 70%);"
		></div>
		<div
			class="absolute -right-24 -top-16 h-[30rem] w-[30rem] rounded-full opacity-40 blur-3xl"
			style="background: radial-gradient(circle, color-mix(in srgb, var(--accent-action) 14%, transparent), transparent 70%);"
		></div>
		<div class="bv-landing-grid absolute inset-0"></div>
	</div>

	<header class="relative z-10 flex justify-end lg:px-8">
		<ThemeToggle />
	</header>

	<main
		class="relative z-10 mt-4 grid flex-1 grid-cols-1 gap-8 lg:mt-2 lg:grid-cols-[1fr_480px] lg:gap-0 lg:pr-8 xl:grid-cols-[1fr_560px]"
	>
		<div class="flex w-full items-center justify-center px-4">
			<div class="flex w-full max-w-[26rem] flex-col items-center">
				<BrandSmiley class="-mb-1" />
				<ArchedWordmark class="mb-3" />
				<EntryCard {form} />
			</div>
		</div>

		<div class="lg:self-start">
			<LandingCornerCards />
		</div>
	</main>
</div>
