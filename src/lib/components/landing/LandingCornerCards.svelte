<script lang="ts">
	import { ArrowRight, BookOpen, Check, Code2, Copy, HelpCircle, Mail, Play } from '@lucide/svelte';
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
	<section
		aria-label="About Blunderville"
		class="flex w-full flex-col justify-between rounded-lg border p-4 shadow-sm lg:w-[460px]"
		style="background-color: var(--bg-card); border-color: var(--border-subtle);"
	>
		<div class="space-y-1.5">
			<div class="flex items-center gap-2">
				<BookOpen class="h-4 w-4 shrink-0" style="color: var(--accent-brand);" aria-hidden="true" />
				<h2 class="text-sm font-bold" style="color: var(--text-primary);">
					About Blunderville
				</h2>
			</div>
			<p class="text-xs leading-relaxed" style="color: var(--text-muted);">
				Run live chess lessons from prepped PGNs, sidelines, and private notes while students only
				see moves as you play them on the board. Includes coach-controlled engine and opening tools,
				homework tracking, and student accounts that never require student emails.
			</p>
		</div>
		<div class="mt-3 flex flex-wrap items-center justify-end gap-2">
			<a
				href="/demo"
				class="bv-btn inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold text-[#FFFDF8]"
				style="background-color: var(--accent-action);"
			>
				<Play class="h-3.5 w-3.5" aria-hidden="true" />
				<span>Try Interactive Demo</span>
			</a>
			<a
				href="/about"
				class="bv-btn inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-medium"
				style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
			>
				<span>Read more</span>
				<ArrowRight class="h-3.5 w-3.5" aria-hidden="true" />
			</a>
		</div>
	</section>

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
				For engineers and recruiters: how live classroom permissions and move-tree masking work under
				the hood, the architectural trade-offs we hit, and how the codebase was verified and
				shipped.
			</p>
		</div>
		<span
			class="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold"
			style="color: var(--accent-brand);"
		>
			<span>See how it works</span>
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
