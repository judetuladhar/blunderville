<script lang="ts">
	import { ArrowRight, BookOpen, Check, Code2, Copy, HelpCircle, Mail } from '@lucide/svelte';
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

<div class="flex w-full flex-col items-stretch gap-3 lg:items-end">
	<a
		href="/about"
		class="bv-bento-card flex w-full flex-col justify-between rounded-lg border p-4 shadow-sm lg:w-[460px]"
		style="background-color: var(--bg-card); border-color: var(--border-subtle);"
	>
		<div class="space-y-1.5">
			<div class="flex items-center gap-2">
				<BookOpen class="h-4 w-4 shrink-0" style="color: var(--accent-brand);" aria-hidden="true" />
				<h2 class="text-sm font-bold" style="color: var(--text-primary);">
					About &amp; What's New in Blunderville
				</h2>
			</div>
			<p class="text-xs leading-relaxed" style="color: var(--text-muted);">
				Anti-spoiler classrooms, zero-friction guest join codes, and Lichess-inspired board
				ergonomics built for coaches, students, and parents.
			</p>
		</div>
		<span
			class="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold"
			style="color: var(--accent-action);"
		>
			<span>Read the story</span>
			<ArrowRight class="h-3.5 w-3.5" aria-hidden="true" />
		</span>
	</a>

	<a
		href="/how-it-works"
		class="bv-bento-card flex w-full flex-col justify-between rounded-lg border p-4 shadow-sm lg:w-[380px]"
		style="background-color: var(--bg-card); border-color: var(--border-subtle);"
	>
		<div class="space-y-1.5">
			<div class="flex items-center gap-2">
				<Code2 class="h-4 w-4 shrink-0" style="color: var(--accent-action);" aria-hidden="true" />
				<h2 class="text-sm font-bold" style="color: var(--text-primary);">
					How Blunderville Works
				</h2>
			</div>
			<p class="text-xs leading-relaxed" style="color: var(--text-muted);">
				Cloudflare Workers, SQLite Durable Objects, server-side move masking, and Stockfish
				evaluation.
			</p>
		</div>
		<span
			class="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold"
			style="color: var(--accent-brand);"
		>
			<span>Explore the architecture</span>
			<ArrowRight class="h-3.5 w-3.5" aria-hidden="true" />
		</span>
	</a>

	<div
		class="flex w-full flex-col gap-2.5 rounded-lg border p-4 text-xs shadow-sm lg:w-[300px]"
		style="background-color: var(--bg-card); border-color: var(--border-subtle);"
	>
		<div class="space-y-0.5">
			<p class="text-sm font-bold" style="color: var(--text-primary);">Contact &amp; Q&amp;A</p>
			<p style="color: var(--text-muted);">
				Coaching, onboarding, or recruiting questions?
			</p>
		</div>

		<div class="flex flex-wrap items-center gap-1.5">
			<a
				href={`mailto:${CONTACT_EMAIL}`}
				class="bv-btn inline-flex items-center gap-1 rounded-md border px-2 py-1 font-medium"
				style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
			>
				<Mail class="h-3 w-3" style="color: var(--accent-brand);" aria-hidden="true" />
				<span class="truncate">{CONTACT_EMAIL}</span>
			</a>
			<button
				type="button"
				onclick={copyEmail}
				class="bv-btn inline-flex items-center gap-1 rounded-md border px-2 py-1 font-medium cursor-pointer"
				style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
			>
				{#if copied}
					<Check class="h-3 w-3" style="color: var(--accent-action);" aria-hidden="true" />
					<span>Copied</span>
				{:else}
					<Copy class="h-3 w-3" aria-hidden="true" />
					<span>Copy</span>
				{/if}
			</button>
			<a
				href="/qa"
				class="bv-btn inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold text-[#FFFDF8]"
				style="background-color: var(--accent-action);"
			>
				<HelpCircle class="h-3 w-3" aria-hidden="true" />
				<span>Q&amp;A</span>
			</a>
		</div>
	</div>
</div>
