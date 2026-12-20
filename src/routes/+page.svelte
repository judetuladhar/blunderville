<script lang="ts">
	import { Check, Copy, Play } from '@lucide/svelte';
	import ArchedWordmark from '$lib/components/brand/ArchedWordmark.svelte';
	import SmileyCluster from '$lib/components/brand/SmileyCluster.svelte';
	import EntryCard, { type EntryFormState } from '$lib/components/landing/EntryCard.svelte';
	import ThemeToggle from '$lib/components/ui/ThemeToggle.svelte';
	import { CONTACT_EMAIL } from '$lib/config/site';

	let { form }: { form: EntryFormState | null } = $props();

	let copied = $state(false);

	async function copySupportEmail(): Promise<void> {
		try {
			await navigator.clipboard.writeText(CONTACT_EMAIL);
			copied = true;
			setTimeout(() => {
				copied = false;
			}, 2000);
		} catch {
			copied = false;
		}
	}
</script>

<div class="min-h-screen flex flex-col justify-between px-4 py-5 sm:px-6">
	<header class="flex justify-end">
		<ThemeToggle />
	</header>

	<main class="my-auto py-6">
		<div class="mx-auto grid max-w-5xl grid-cols-1 items-center lg:grid-cols-[1fr_minmax(0,26rem)_1fr]">
			<div class="hidden lg:flex items-center justify-end pr-8">
				<SmileyCluster class="max-w-[14rem]" />
			</div>

			<div class="mx-auto flex w-full max-w-[26rem] flex-col items-center">
				<div class="mb-3 lg:hidden">
					<SmileyCluster />
				</div>
				<ArchedWordmark class="mb-3" />
				<EntryCard {form} />

				<div class="mt-4 flex flex-col items-center gap-1 text-center">
					<a
						href="/demo"
						class="bv-btn inline-flex items-center gap-1.5 rounded-md border px-3.5 py-1.5 text-xs font-semibold shadow-sm"
						style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
					>
						<Play class="h-3.5 w-3.5" style="color: var(--accent-action);" aria-hidden="true" />
						<span>Try Interactive Demo</span>
					</a>
					<span class="text-[11px]" style="color: var(--text-muted);">
						Explore Coach and Student controls with no login required
					</span>
				</div>
			</div>

			<div class="hidden lg:block" aria-hidden="true"></div>
		</div>
	</main>

	<footer class="mx-auto w-full max-w-2xl pt-4 text-center text-xs" style="color: var(--text-muted);">
		<p>
			Student accounts are created and managed by your coach. For coach onboarding or support, contact
			<button
				type="button"
				onclick={copySupportEmail}
				class="bv-btn ml-1 inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-medium cursor-pointer"
				style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
			>
				<span>{CONTACT_EMAIL}</span>
				{#if copied}
					<Check class="h-3 w-3" aria-hidden="true" />
				{:else}
					<Copy class="h-3 w-3" aria-hidden="true" />
				{/if}
			</button>
		</p>
	</footer>
</div>
