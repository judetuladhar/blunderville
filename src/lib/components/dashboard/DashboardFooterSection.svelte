<script lang="ts">
	import { ArrowRight, BookOpen, Check, Code2, Copy, HelpCircle, Mail } from '@lucide/svelte';
	import { CONTACT_EMAIL } from '$lib/config/site';

	let { fromParam = '' }: { fromParam?: string } = $props();
	let suffix = $derived(fromParam ? `?from=${encodeURIComponent(fromParam)}` : '');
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

<section class="mt-8 space-y-4">
	<div class="grid grid-cols-1 gap-4 md:grid-cols-2">
		<a
			href={`/about${suffix}`}
			class="bv-bento-card flex flex-col justify-between rounded-lg border p-5 shadow-sm"
		>
			<div class="space-y-2">
				<div class="flex items-center gap-2">
					<BookOpen class="h-4 w-4" style="color: var(--accent-brand);" aria-hidden="true" />
					<h2 class="text-base font-bold" style="color: var(--text-primary);">
						About &amp; What's New in Blunderville
					</h2>
				</div>
				<p class="text-xs leading-relaxed" style="color: var(--text-muted);">
					Read how Blunderville's anti-spoiler classrooms, Lichess-inspired ergonomics, and recent
					upgrades came together for coaches, students, and parents.
				</p>
			</div>
			<span class="mt-4 inline-flex items-center gap-1 text-xs font-semibold" style="color: var(--accent-action);">
				<span>Read the story</span>
				<ArrowRight class="h-3.5 w-3.5" aria-hidden="true" />
			</span>
		</a>

		<a
			href={`/how-it-works${suffix}`}
			class="bv-bento-card flex flex-col justify-between rounded-lg border p-5 shadow-sm"
		>
			<div class="space-y-2">
				<div class="flex items-center gap-2">
					<Code2 class="h-4 w-4" style="color: var(--accent-action);" aria-hidden="true" />
					<h2 class="text-base font-bold" style="color: var(--text-primary);">
						How Blunderville Works
					</h2>
				</div>
				<p class="text-xs leading-relaxed" style="color: var(--text-muted);">
					For engineers and recruiters: inspect the Cloudflare Workers + SQLite Durable Object
					architecture, server-side move-tree masking, and browser Stockfish pipeline.
				</p>
			</div>
			<span class="mt-4 inline-flex items-center gap-1 text-xs font-semibold" style="color: var(--accent-brand);">
				<span>Explore the architecture</span>
				<ArrowRight class="h-3.5 w-3.5" aria-hidden="true" />
			</span>
		</a>
	</div>

	<div
		class="flex flex-wrap items-center justify-between gap-3 rounded-lg border px-5 py-4 text-xs shadow-sm"
		style="background-color: var(--bg-card); border-color: var(--border-subtle);"
	>
		<div class="space-y-0.5">
			<p class="font-bold" style="color: var(--text-primary);">Contact &amp; Q&amp;A</p>
			<p style="color: var(--text-muted);">
				Questions about coaching, school onboarding, bug reports, or recruiting? Reach out anytime.
			</p>
		</div>

		<div class="flex flex-wrap items-center gap-2">
			<a
				href={`mailto:${CONTACT_EMAIL}`}
				class="bv-btn inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 font-medium"
				style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
			>
				<Mail class="h-3.5 w-3.5" style="color: var(--accent-brand);" aria-hidden="true" />
				<span>{CONTACT_EMAIL}</span>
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
			<a
				href={`/qa${suffix}`}
				class="bv-btn inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-semibold text-[#FFFDF8]"
				style="background-color: var(--accent-action);"
			>
				<HelpCircle class="h-3.5 w-3.5" aria-hidden="true" />
				<span>Q&amp;A</span>
			</a>
		</div>
	</div>
</section>
