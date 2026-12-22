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
				Blunderville is a focused chess coaching and study workspace built for live lessons: fast
				6-character room codes, spoiler-free PGN walkthroughs, and server-controlled board tools.
			</p>
			<div class="mt-4">
				<a
					href="/demo"
					class="bv-btn inline-flex items-center gap-1.5 rounded-md bg-[#185A3F] px-3.5 py-2 text-xs font-semibold text-[#FFFDF8] hover:bg-[#1F6E4E]"
				>
					<Play class="h-3.5 w-3.5" aria-hidden="true" />
					<span>Try interactive demo</span>
				</a>
			</div>
		</section>

		<section
			class="space-y-3 rounded-lg border p-6 shadow-sm"
			style="background-color: var(--bg-card); border-color: var(--border-subtle);"
		>
			<h2 class="text-base font-bold" style="color: var(--text-primary);">
				Inspired by Lichess Studies
			</h2>
			<p class="text-sm leading-relaxed" style="color: var(--text-muted);">
				Lichess Studies is outstanding for collaborative PGN analysis, and much of Blunderville's
				board ergonomics (right-click arrows, left-click arrow clearing, corner board resizing,
				authentic wood move audio, and open-source cburnett, merida, and alpha piece sets) comes
				directly from Lichess.
			</p>
			<p class="text-sm leading-relaxed" style="color: var(--text-muted);">
				In live 1-on-1 and group coaching, however, coaches hit three recurring friction points:
				preventing students from clicking ahead into prepared sidelines without juggling separate
				chapters, toggling or freezing board tools (Engine, Opening Database, Annotate, Free-Edit,
				and Freeze) from the server in real time, and onboarding younger students safely without
				requiring an email address or exposing them to public DMs.
			</p>
		</section>

		<section
			class="space-y-3 rounded-lg border p-6 shadow-sm"
			style="background-color: var(--bg-card); border-color: var(--border-subtle);"
		>
			<h2 class="text-base font-bold" style="color: var(--text-primary);">
				What Blunderville ships today
			</h2>
			<ul class="list-disc space-y-2 pl-5 text-sm leading-relaxed" style="color: var(--text-muted);">
				<li>
					<strong style="color: var(--text-primary);">Anti-spoiler lesson projection:</strong>
					Prepared lines are pruned on the server beyond the coach's cursor in Played-Only or Hidden
					mode, and finished rooms support 1-click Save Copy to Collections.
				</li>
				<li>
					<strong style="color: var(--text-primary);">Server-enforced student access:</strong>
					Coaches toggle Movement, Free-Edit, Annotate, Engine, and Opening Database per room or per
					student, or lock the room with Sync &amp; Freeze.
				</li>
				<li>
					<strong style="color: var(--text-primary);">Collections, PGN batch import, and exports:</strong>
					Drop multi-game PGN files into Collections, explore lines with Cloud Eval or local
					Stockfish, and export PGN or Markdown lesson bundles.
				</li>
				<li>
					<strong style="color: var(--text-primary);">Profiles, daily puzzles, and Kid Mode:</strong>
					Link API-verified Lichess and Chess.com ratings, solve daily puzzles with streak freezes,
					and protect student accounts with zero-email rosters, Guardian Locks, and Recovery Keys.
				</li>
			</ul>
		</section>

		<section
			class="space-y-3 rounded-lg border p-6 shadow-sm"
			style="background-color: var(--bg-card); border-color: var(--border-subtle);"
		>
			<h2 class="text-base font-bold" style="color: var(--text-primary);">
				Current scope and contact
			</h2>
			<ul class="list-disc space-y-2 pl-5 text-sm leading-relaxed" style="color: var(--text-muted);">
				<li>
					Engine analysis uses Lichess Cloud Eval with a single-threaded browser Stockfish fallback
					rather than a heavy multi-threaded server engine cluster.
				</li>
				<li>
					Live classrooms focus on the shared board, notation, and text chat, so coaches pair
					Blunderville with Zoom, Google Meet, or Discord for voice and video.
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
