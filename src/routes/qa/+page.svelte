<script lang="ts">
	import { page } from '$app/state';
	import { ArrowLeft, Mail } from '@lucide/svelte';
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

	const FAQS: Array<{ q: string; a: string }> = [
		{
			q: 'How do students or guests join a live classroom?',
			a: 'Guests can enter any 6-character room code right on the home page with no account needed. Signed-in students also receive direct one-click invites at the top of their Dashboard.'
		},
		{
			q: 'How does Anti-Spoiler Played-Only mode work?',
			a: 'When a coach prepares a multi-chapter lesson ahead of time, Played-Only mode hides future moves past the coach cursor on the server so students cannot click ahead to see the answer early.'
		},
		{
			q: 'Why is there no public Sign Up button?',
			a: 'Blunderville uses a closed-pyramid model designed for coaching and classrooms: coaches create and manage their student rosters, or connect with existing accounts using 8-character Connect Codes and QR cards.'
		},
		{
			q: 'How do Kid Mode and Recovery Keys protect younger players?',
			a: 'Enabling Kid Mode locks profile edits, password changes, and coach unlinking behind an Adult/Guardian password. Coaches or guardians can also issue one-time Recovery Keys for safe password resets.'
		},
		{
			q: 'Which external rating platforms are supported?',
			a: 'Profiles support Chess.com, Lichess (with automatic browser-CORS sync fallback and settled all-time peaks), and ChessTempo Rapid, Blitz, Bullet, and Puzzle ratings.'
		},
		{
			q: 'How do Activity and Daily Puzzle streaks and freezes work?',
			a: 'Visiting your workspace or solving today\'s Daily Puzzle advances your streak. You start with 1 Streak Freeze (earning another every 7 days up to 3) which automatically protects your activity streak if you miss a single day.'
		}
	];
</script>

<svelte:head>
	<title>Blunderville Q&amp;A</title>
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

	<main class="mx-auto mt-6 max-w-3xl space-y-5">
		<section
			class="rounded-lg border p-6 shadow-sm"
			style="background-color: var(--bg-card); border-color: var(--border-subtle);"
		>
			<h1 class="text-2xl font-bold tracking-tight" style="color: var(--text-primary);">
				Questions &amp; Answers
			</h1>
			<p class="mt-2 text-sm" style="color: var(--text-muted);">
				Common questions about classrooms, student safety, ratings, and streaks.
			</p>
		</section>

		<div class="space-y-3">
			{#each FAQS as item (item.q)}
				<section
					class="rounded-lg border p-5 shadow-sm"
					style="background-color: var(--bg-card); border-color: var(--border-subtle);"
				>
					<h2 class="text-sm font-bold" style="color: var(--text-primary);">{item.q}</h2>
					<p class="mt-1.5 text-xs leading-relaxed" style="color: var(--text-muted);">{item.a}</p>
				</section>
			{/each}
		</div>

		<section
			class="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-5 text-xs shadow-sm"
			style="background-color: var(--bg-card); border-color: var(--border-subtle);"
		>
			<span style="color: var(--text-muted);">Still have a question or bug report?</span>
			<a
				href={`mailto:${CONTACT_EMAIL}`}
				class="bv-btn inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-semibold text-[#FFFDF8]"
				style="background-color: var(--accent-action);"
			>
				<Mail class="h-3.5 w-3.5" aria-hidden="true" />
				<span>{CONTACT_EMAIL}</span>
			</a>
		</section>
	</main>
</div>
