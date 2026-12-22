<script lang="ts">
	import { Check, Copy } from '@lucide/svelte';
	import BrandSmiley from '$lib/components/brand/BrandSmiley.svelte';
	import { CONTACT_EMAIL } from '$lib/config/site';

	let copied = $state(false);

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

<footer id="contact" class="mx-auto w-full max-w-6xl pb-12 pt-2">
	<div
		class="flex flex-col justify-between gap-6 rounded-lg border p-6 text-xs shadow-sm md:flex-row md:items-center"
		style="background-color: var(--bg-card); border-color: var(--border-subtle);"
	>
		<div class="space-y-2.5">
			<div class="flex items-center gap-2.5">
				<BrandSmiley class="!h-7 !w-9 shrink-0" />
				<span
					class="text-lg font-bold leading-none tracking-tight"
					style="font-family: 'Fredoka', ui-rounded, 'SF Pro Rounded', system-ui, sans-serif; color: var(--accent-brand);"
				>
					blunderville
				</span>
			</div>
			<p class="max-w-md leading-relaxed" style="color: var(--text-muted);">
				Questions about coaching, school onboarding, or recruiting? Reach out directly.
			</p>
			<div class="flex flex-wrap items-center gap-2">
				<a
					href={`mailto:${CONTACT_EMAIL}`}
					class="bv-btn rounded-md border px-2.5 py-1.5 font-medium"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
				>
					{CONTACT_EMAIL}
				</a>
				<button
					type="button"
					onclick={copyEmail}
					class="bv-btn inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 font-medium cursor-pointer"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
				>
					{#if copied}
						<Check class="h-3.5 w-3.5" style="color: var(--accent-action);" aria-hidden="true" />
						<span>Copied</span>
					{:else}
						<Copy class="h-3.5 w-3.5" aria-hidden="true" />
						<span>Copy</span>
					{/if}
				</button>
			</div>
		</div>

		<nav aria-label="Footer navigation" class="flex flex-wrap items-center gap-x-5 gap-y-2 font-medium">
			<a href="/demo" class="hover:underline" style="color: var(--text-primary);">Interactive Demo</a>
			<a href="/about" class="hover:underline" style="color: var(--text-muted);">About</a>
			<a href="/how-it-works" class="hover:underline" style="color: var(--text-muted);">How it works</a>
			<a href="/qa" class="hover:underline" style="color: var(--text-muted);">Q&amp;A</a>
			<a href="/privacy" class="hover:underline" style="color: var(--text-muted);">Privacy</a>
		</nav>
	</div>
</footer>
