<script lang="ts">
	import { Check, Copy } from '@lucide/svelte';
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

<section id="for-coaches" class="mx-auto w-full max-w-6xl space-y-8 pb-12 pt-4">
	<div class="grid grid-cols-1 gap-5 lg:grid-cols-3">
		<div
			class="bv-card-lift flex flex-col justify-between rounded-lg border p-5 shadow-sm"
			style="background-color: var(--bg-card); border-color: var(--border-subtle);"
		>
			<div class="space-y-3">
				<svg viewBox="0 0 36 36" class="h-8 w-8" aria-hidden="true" style="color: var(--accent-brand);">
					<path
						d="M7 9.5C7 8.1 8.1 7 9.5 7H17v21H9.5A2.5 2.5 0 0 0 7 30.5V9.5Zm22 0C29 8.1 27.9 7 26.5 7H19v21h7.5a2.5 2.5 0 0 1 2.5 2.5V9.5Z"
						fill="none"
						stroke="currentColor"
						stroke-width="2.4"
						stroke-linecap="round"
						stroke-linejoin="round"
					/>
				</svg>
				<h3 class="text-lg font-bold" style="color: var(--text-primary);">For coaches</h3>
				<p class="text-xs leading-relaxed" style="color: var(--text-muted);">
					Prep once, teach anywhere. Bring your PGNs and run the class from a single board.
				</p>
				<ul class="space-y-1.5 text-xs" style="color: var(--text-primary);">
					<li class="flex items-center gap-2">
						<Check class="h-3.5 w-3.5 shrink-0" style="color: var(--accent-action);" aria-hidden="true" />
						<span>Chapters, sidelines &amp; private notes</span>
					</li>
					<li class="flex items-center gap-2">
						<Check class="h-3.5 w-3.5 shrink-0" style="color: var(--accent-action);" aria-hidden="true" />
						<span>Grant or freeze student move access</span>
					</li>
					<li class="flex items-center gap-2">
						<Check class="h-3.5 w-3.5 shrink-0" style="color: var(--accent-action);" aria-hidden="true" />
						<span>Engine &amp; opening explorer on demand</span>
					</li>
				</ul>
			</div>

			<div
				class="mt-4 space-y-1.5 rounded-md border p-2.5 text-[11px]"
				style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
			>
				<span class="block font-semibold" style="color: var(--text-muted);">Student Access</span>
				<div class="flex flex-wrap gap-x-3 gap-y-1 font-medium">
					<span class="inline-flex items-center gap-1"><span class="h-1.5 w-1.5 rounded-full" style="background-color: var(--accent-action);"></span>Moves</span>
					<span class="inline-flex items-center gap-1"><span class="h-1.5 w-1.5 rounded-full" style="background-color: var(--accent-action);"></span>Free-Edit</span>
					<span class="inline-flex items-center gap-1"><span class="h-1.5 w-1.5 rounded-full" style="background-color: var(--accent-action);"></span>Annotate</span>
					<span class="inline-flex items-center gap-1"><span class="h-1.5 w-1.5 rounded-full" style="background-color: #d97706;"></span>Engine</span>
					<span class="inline-flex items-center gap-1"><span class="h-1.5 w-1.5 rounded-full" style="background-color: var(--accent-action);"></span>Database</span>
				</div>
			</div>
		</div>

		<div
			class="bv-card-lift flex flex-col justify-between rounded-lg border p-5 shadow-sm"
			style="background-color: var(--bg-card); border-color: var(--border-subtle);"
		>
			<div class="space-y-3">
				<svg viewBox="0 0 36 36" class="h-8 w-8" aria-hidden="true" style="color: var(--accent-action);">
					<path
						d="M18 7c3.5 0 6 2.5 6 5.6 0 2.1-1.1 3.9-2.7 4.9L24 26H12l2.7-8.5A5.8 5.8 0 0 1 12 12.6C12 9.5 14.5 7 18 7Zm-8 22h16"
						fill="none"
						stroke="currentColor"
						stroke-width="2.4"
						stroke-linecap="round"
						stroke-linejoin="round"
					/>
				</svg>
				<h3 class="text-lg font-bold" style="color: var(--text-primary);">For students</h3>
				<p class="text-xs leading-relaxed" style="color: var(--text-muted);">
					Join with a code, follow along live and keep practicing between lessons.
				</p>
				<ul class="space-y-1.5 text-xs" style="color: var(--text-primary);">
					<li class="flex items-center gap-2">
						<Check class="h-3.5 w-3.5 shrink-0" style="color: var(--accent-action);" aria-hidden="true" />
						<span>Homework &amp; pinned study links</span>
					</li>
					<li class="flex items-center gap-2">
						<Check class="h-3.5 w-3.5 shrink-0" style="color: var(--accent-action);" aria-hidden="true" />
						<span>Daily puzzles with streak freezes</span>
					</li>
					<li class="flex items-center gap-2">
						<Check class="h-3.5 w-3.5 shrink-0" style="color: var(--accent-action);" aria-hidden="true" />
						<span>Safe accounts without needing an email</span>
					</li>
					<li class="flex items-center gap-2">
						<Check class="h-3.5 w-3.5 shrink-0" style="color: var(--accent-action);" aria-hidden="true" />
						<span>Link Chess.com, Lichess &amp; ChessTempo ratings</span>
					</li>
					<li class="flex items-center gap-2">
						<Check class="h-3.5 w-3.5 shrink-0" style="color: var(--accent-action);" aria-hidden="true" />
						<span>Add friends &amp; practice on the Analysis Board</span>
					</li>
				</ul>
			</div>
		</div>

		<div
			id="under-the-hood"
			class="bv-card-lift flex flex-col justify-between rounded-lg border p-5 shadow-sm"
			style="background-color: var(--bg-card); border-color: var(--border-subtle);"
		>
			<div class="space-y-3">
				<svg viewBox="0 0 36 36" class="h-8 w-8" aria-hidden="true" style="color: var(--accent-brand);">
					<path
						d="M12 11L5 18l7 7M24 11l7 7-7 7M20.5 8.5l-5 19"
						fill="none"
						stroke="currentColor"
						stroke-width="2.4"
						stroke-linecap="round"
						stroke-linejoin="round"
					/>
				</svg>
				<h3 class="text-lg font-bold" style="color: var(--text-primary);">Under the hood</h3>
				<p class="text-xs leading-relaxed" style="color: var(--text-muted);">
					Live classroom permissions, move-tree masking, the trade-offs behind them, and how the
					codebase was verified and shipped.
				</p>
			</div>

			<div class="mt-4 space-y-2.5">
				<pre
					class="overflow-x-auto rounded-md border p-2.5 font-mono text-[11px] leading-snug"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
				>function visibleTree(tree, role, ply) &#123;
  if (role === 'coach') return tree;
  return pruneAfterCursor(tree, ply);
&#125;</pre>
				<a
					href="/how-it-works"
					class="inline-flex items-center gap-1 text-xs font-semibold hover:underline"
					style="color: var(--accent-brand);"
				>
					<span>See how it works</span>
				</a>
			</div>
		</div>
	</div>

	<footer
		id="contact"
		class="flex flex-wrap items-center justify-between gap-4 rounded-lg border px-5 py-4 text-xs shadow-sm"
		style="background-color: var(--bg-card); border-color: var(--border-subtle);"
	>
		<div class="space-y-0.5">
			<p class="text-sm font-bold" style="color: var(--text-primary);">
				Questions, coaching onboarding, or feedback
			</p>
			<p style="color: var(--text-muted);">
				Reach out directly or browse common questions and privacy details.
			</p>
		</div>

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
			<a
				href="/qa"
				class="bv-btn rounded-md border px-2.5 py-1.5 font-semibold"
				style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
			>
				Q&amp;A
			</a>
			<a
				href="/about"
				class="bv-btn rounded-md border px-2.5 py-1.5 font-medium"
				style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-muted);"
			>
				About
			</a>
			<a
				href="/privacy"
				class="bv-btn rounded-md border px-2.5 py-1.5 font-medium"
				style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-muted);"
			>
				Privacy
			</a>
			<span class="pl-1 font-medium" style="color: var(--text-muted);">blunderville</span>
		</div>
	</footer>
</section>
