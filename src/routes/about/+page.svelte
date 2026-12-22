<script lang="ts">
	import { page } from '$app/state';
	import { ArrowLeft, Play } from '@lucide/svelte';
	import ThemeToggle from '$lib/components/ui/ThemeToggle.svelte';
	import { CONTACT_EMAIL } from '$lib/config/site';

	let from = $derived(page.url.searchParams.get('from'));
	let backHref = $derived(
		from === 'demo' ? '/demo' : from === 'demo-dashboard' ? '/demo/dashboard' : '/'
	);
	let backLabel = $derived(
		from === 'demo'
			? 'Back to Demo Classroom'
			: from === 'demo-dashboard'
				? 'Back to Demo Dashboard'
				: 'Back'
	);
</script>

<svelte:head>
	<title>About Blunderville</title>
</svelte:head>

<div class="min-h-screen px-4 py-6 sm:px-6">
	<header class="mx-auto flex max-w-3xl items-center justify-between gap-3">
		<a
			href={backHref}
			class="bv-btn inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium"
			style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
		>
			<ArrowLeft class="h-4 w-4" aria-hidden="true" />
			<span>{backLabel}</span>
		</a>
		<ThemeToggle />
	</header>

	<main class="mx-auto mt-6 max-w-3xl space-y-6">
		<section
			class="rounded-lg border p-6 shadow-sm"
			style="background-color: var(--bg-card); border-color: var(--border-subtle);"
		>
			<h1 class="text-2xl font-bold tracking-tight" style="color: var(--text-primary);">
				About Blunderville
			</h1>
			<p class="mt-2 text-sm leading-relaxed" style="color: var(--text-muted);">
				Blunderville is a focused chess coaching and study platform built for real lessons: fast
				guest join codes, distraction-free analysis, and classrooms where coaches stay in control
				of what students can see and try.
			</p>
			<div class="mt-4">
				<a
					href="/demo"
					class="bv-btn inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold text-[#FFFDF8]"
					style="background-color: var(--accent-action);"
				>
					<Play class="h-3.5 w-3.5" aria-hidden="true" />
					<span>Try Interactive Demo</span>
				</a>
			</div>
		</section>

		<section
			class="rounded-lg border p-6 shadow-sm space-y-3"
			style="background-color: var(--bg-card); border-color: var(--border-subtle);"
		>
			<h2 class="text-base font-bold" style="color: var(--text-primary);">
				How Blunderville's Features Were Thought Of
			</h2>
			<p class="text-sm leading-relaxed" style="color: var(--text-muted);">
				Coaching online usually forces a trade-off between sharing a chaotic screen call or pasting
				a study link where students immediately click ahead to the answer. Blunderville was designed
				around actual lesson flow: prepare chapters ahead of time in Prep Studio, launch a 6-character
				room code, and guide students move by move without losing them to spoilers or browser tabs.
			</p>
		</section>

		<section
			class="rounded-lg border p-6 shadow-sm space-y-3"
			style="background-color: var(--bg-card); border-color: var(--border-subtle);"
		>
			<h2 class="text-base font-bold" style="color: var(--text-primary);">
				Inspired by Lichess
			</h2>
			<p class="text-sm leading-relaxed" style="color: var(--text-muted);">
				Much of Blunderville's board ergonomics come straight from Lichess: right-click arrows and
				square highlights, left-click arrow clearing, corner board resizing, clean typographic
				status dots instead of noisy badges, and authentic open-source cburnett, merida, and alpha
				piece sets.
			</p>
		</section>

		<section
			class="rounded-lg border p-6 shadow-sm space-y-3"
			style="background-color: var(--bg-card); border-color: var(--border-subtle);"
		>
			<h2 class="text-base font-bold" style="color: var(--text-primary);">
				What Makes Blunderville Unique
			</h2>
			<ul class="list-disc space-y-2 pl-5 text-sm leading-relaxed" style="color: var(--text-muted);">
				<li>
					<strong style="color: var(--text-primary);">Anti-Spoiler Played-Only Projection:</strong>
					Prepared lesson lines are pruned on the server beyond the coach's current cursor so students
					cannot jump ahead to tactical answers before the coach reveals them.
				</li>
				<li>
					<strong style="color: var(--text-primary);">Server-Enforced Tool Locks:</strong>
					Coaches can toggle Movement, Free Movement, Annotation, Engine, and Masters Database per room
					or per student, hiding locked tabs cleanly.
				</li>
				<li>
					<strong style="color: var(--text-primary);">Zero-Shift Floating Free-Edit Tray:</strong>
					Setting up drills or endgame puzzles floats spare pieces beside the board without shrinking
					or shifting the board layout.
				</li>
				<li>
					<strong style="color: var(--text-primary);">Closed-Pyramid Accounts & Kid Mode:</strong>
					Coaches provision and manage student accounts with Guardian locks and one-time Recovery Keys,
					while guests can join any public room with a 6-character code.
				</li>
			</ul>
		</section>

		<section
			class="rounded-lg border p-6 shadow-sm space-y-3"
			style="background-color: var(--bg-card); border-color: var(--border-subtle);"
		>
			<h2 class="text-base font-bold" style="color: var(--text-primary);">
				Still Ahead & Current Limitations
			</h2>
			<ul class="list-disc space-y-2 pl-5 text-sm leading-relaxed" style="color: var(--text-muted);">
				<li>
					Engine evaluation uses Lichess Cloud Eval with a single-threaded browser Stockfish fallback
					rather than a heavy multi-threaded server engine cluster.
				</li>
				<li>
					Live classrooms focus on the shared board, notation, and text chat, so coaches pair
					Blunderville with their preferred voice or video call (Zoom, Meet, or Discord).
				</li>
				<li>
					Move sound effects (capture, check, castle) and automated PGN/Markdown lesson note export
					bundles are planned for upcoming polish releases.
				</li>
				<li>
					Feedback is welcome anytime at
					<a href={`mailto:${CONTACT_EMAIL}`} class="underline" style="color: var(--accent-brand);">
						{CONTACT_EMAIL}
					</a>.
				</li>
			</ul>
		</section>
	</main>
</div>
