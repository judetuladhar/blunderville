<script lang="ts">
	import { ArrowRight, BookOpen, Check, Copy, HelpCircle, Mail, Play } from '@lucide/svelte';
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

<div class="flex w-full flex-col items-stretch gap-3.5 lg:items-end">
	<section
		aria-label="About Blunderville"
		class="bv-card-lift flex min-h-[144px] w-full items-center gap-5 rounded-lg border p-5 shadow-sm sm:p-6 lg:w-[480px] xl:w-[560px]"
		style="background-color: var(--bg-card); border-color: var(--border-subtle);"
	>
		<div class="flex w-14 shrink-0 items-center justify-center" aria-hidden="true">
			<BookOpen class="h-10 w-10" strokeWidth={2.25} style="color: var(--accent-brand);" />
		</div>
		<div class="flex min-w-0 flex-1 flex-col justify-between gap-3">
			<div class="space-y-1.5">
				<h2 class="text-base font-bold" style="color: var(--text-primary);">
					About Blunderville
				</h2>
				<p class="text-xs leading-relaxed" style="color: var(--text-muted);">
					Run live chess lessons from prepped PGNs, sidelines, and private notes while students only
					see moves as you play them on the board. Includes coach-controlled engine and opening tools,
					homework tracking, and student accounts that never require student emails.
				</p>
			</div>
			<div class="flex flex-wrap items-center justify-end gap-2">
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
		</div>
	</section>

	<a
		href="/how-it-works"
		class="bv-bento-card bv-card-lift flex min-h-[124px] w-full items-center gap-5 rounded-lg border p-5 shadow-sm sm:p-6 lg:w-[400px] xl:w-[470px]"
	>
		<div class="flex w-14 shrink-0 items-center justify-center" aria-hidden="true">
			<svg viewBox="0 0 44 36" class="h-9 w-11" style="color: var(--accent-action);">
				<path
					d="M14 9 L5 18 L14 27 M30 9 L39 18 L30 27 M25 6 L19 30"
					fill="none"
					stroke="currentColor"
					stroke-width="3.5"
					stroke-linecap="round"
					stroke-linejoin="round"
				/>
			</svg>
		</div>
		<div class="flex min-w-0 flex-1 flex-col justify-between gap-2.5">
			<div class="space-y-1.5">
				<h2 class="text-base font-bold" style="color: var(--text-primary);">
					How Blunderville Works
				</h2>
				<p class="text-xs leading-relaxed" style="color: var(--text-muted);">
					For engineers and recruiters: how live classroom permissions and move-tree masking work
					under the hood, the architectural trade-offs we hit, and how the codebase was verified
					and shipped.
				</p>
			</div>
			<span
				class="inline-flex items-center gap-1 text-xs font-semibold"
				style="color: var(--accent-brand);"
			>
				<span>See how it works</span>
				<ArrowRight class="h-3.5 w-3.5" aria-hidden="true" />
			</span>
		</div>
	</a>

	<div
		class="bv-card-lift flex min-h-[108px] w-full items-center gap-5 rounded-lg border p-5 text-xs shadow-sm sm:p-6 lg:w-[320px] xl:w-[380px]"
		style="background-color: var(--bg-card); border-color: var(--border-subtle);"
	>
		<div class="flex w-14 shrink-0 items-center justify-center" aria-hidden="true">
			<span
				class="text-4xl font-bold leading-none select-none"
				style="font-family: 'Fredoka', ui-rounded, 'SF Pro Rounded', system-ui, sans-serif; color: var(--accent-brand);"
			>
				?
			</span>
		</div>
		<div class="flex min-w-0 flex-1 flex-col gap-2.5">
			<div class="space-y-0.5">
				<p class="text-base font-bold" style="color: var(--text-primary);">Contact &amp; Q&amp;A</p>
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
</div>
