<script lang="ts">
	import { Check, Copy, Moon, Sun } from '@lucide/svelte';
	import ArchedWordmark from '$lib/components/brand/ArchedWordmark.svelte';
	import SmileyBishop from '$lib/components/brand/SmileyBishop.svelte';
	import EntryCard, { type EntryFormState } from '$lib/components/landing/EntryCard.svelte';
	import { themeStore } from '$lib/stores/theme.svelte';

	let { form }: { form: EntryFormState | null } = $props();

	const SUPPORT_EMAIL = 'support@blunderville.com';
	let copied = $state(false);

	async function copySupportEmail(): Promise<void> {
		try {
			await navigator.clipboard.writeText(SUPPORT_EMAIL);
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
		<button
			type="button"
			onclick={() => themeStore.toggle()}
			aria-label={themeStore.isDark
				? 'Switch to Crinkled Cream Paper theme'
				: 'Switch to Moonlit Paper theme'}
			class="bv-btn inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm font-medium cursor-pointer"
			style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
		>
			{#if themeStore.isDark}
				<Sun class="h-4 w-4" aria-hidden="true" />
				<span>Cream Paper</span>
			{:else}
				<Moon class="h-4 w-4" aria-hidden="true" />
				<span>Moonlit</span>
			{/if}
		</button>
	</header>

	<main class="my-auto py-6">
		<div class="mx-auto grid max-w-5xl grid-cols-1 items-center lg:grid-cols-[1fr_minmax(0,26rem)_1fr]">
			<div class="hidden lg:flex items-center justify-end pr-10">
				<SmileyBishop />
			</div>

			<div class="mx-auto flex w-full max-w-[26rem] flex-col items-center">
				<div class="mb-2 lg:hidden">
					<SmileyBishop class="h-24 w-20" />
				</div>
				<ArchedWordmark class="mb-3" />
				<EntryCard {form} />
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
				<span>{SUPPORT_EMAIL}</span>
				{#if copied}
					<Check class="h-3 w-3" aria-hidden="true" />
				{:else}
					<Copy class="h-3 w-3" aria-hidden="true" />
				{/if}
			</button>
		</p>
	</footer>
</div>
