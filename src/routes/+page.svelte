<script lang="ts">
	import EntryCard, { type EntryFormState } from '$lib/components/landing/EntryCard.svelte';
	import LandingAudienceGrid from '$lib/components/landing/LandingAudienceGrid.svelte';
	import LandingFooter from '$lib/components/landing/LandingFooter.svelte';
	import LandingHeader from '$lib/components/landing/LandingHeader.svelte';
	import LandingTwoViewsSection from '$lib/components/landing/LandingTwoViewsSection.svelte';

	let { form }: { form: EntryFormState | null } = $props();
</script>

<div class="relative min-h-screen overflow-x-clip px-4 sm:px-6 lg:px-8">
	<div aria-hidden="true" class="pointer-events-none fixed inset-0 z-0 overflow-hidden">
		<div
			class="absolute -left-24 top-1/4 h-[28rem] w-[28rem] rounded-full opacity-35 blur-3xl"
			style="background: radial-gradient(circle, color-mix(in srgb, var(--accent-brand) 16%, transparent), transparent 70%);"
		></div>
		<div
			class="absolute -right-24 -top-16 h-[30rem] w-[30rem] rounded-full opacity-35 blur-3xl"
			style="background: radial-gradient(circle, color-mix(in srgb, var(--accent-action) 14%, transparent), transparent 70%);"
		></div>
		<div class="bv-landing-grid absolute inset-0"></div>
	</div>

	<div class="relative z-10">
		<LandingHeader />

		<main>
			<section class="mx-auto grid w-full max-w-6xl grid-cols-1 gap-10 py-6 lg:grid-cols-[1.15fr_minmax(0,26rem)] lg:items-start lg:pt-8 lg:pb-4">
				<div class="space-y-6 lg:self-center">
					<div class="space-y-4">
						<h1
							class="text-4xl font-bold tracking-tight sm:text-5xl"
							style="color: var(--text-primary); line-height: 1.08;"
						>
							Teach chess live.<br /><span style="color: var(--accent-brand);">Keep lines private.</span>
						</h1>
						<p
							class="max-w-xl text-base leading-relaxed sm:text-lg"
							style="color: var(--text-muted);"
						>
							Run lessons from prepared PGNs, while students only see the moves and tools that they
							need to see. Coach-controlled student view, homework tracking, and account safety for
							young students.
						</p>
					</div>

					<div class="space-y-2.5">
						<div class="flex flex-wrap items-center gap-3">
							<a
								href="/demo"
								class="bv-btn inline-flex items-center gap-2 rounded-md bg-[#185A3F] px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#1F6E4E]"
							>
								<span>Try the interactive demo</span>
							</a>
							<a
								href="/how-it-works"
								class="bv-btn inline-flex items-center gap-2 rounded-md border px-4 py-3 text-sm font-semibold"
								style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
							>
								<span>How it works</span>
							</a>
						</div>
						<p class="text-xs" style="color: var(--text-muted);">
							No sign-up needed for the demo.
						</p>
					</div>
				</div>

				<div class="mx-auto min-h-[436px] w-full max-w-[26rem] lg:mx-0">
					<EntryCard {form} />
				</div>
			</section>

			<LandingTwoViewsSection />
			<LandingAudienceGrid />
			<LandingFooter />
		</main>
	</div>
</div>
