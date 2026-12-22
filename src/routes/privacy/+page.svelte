<script lang="ts">
	import { page } from '$app/state';
	import { ArrowLeft } from '@lucide/svelte';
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
	<title>Privacy Policy — Blunderville</title>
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
			class="space-y-3 rounded-lg border p-6 shadow-sm"
			style="background-color: var(--bg-card); border-color: var(--border-subtle);"
		>
			<h1 class="text-2xl font-bold tracking-tight" style="color: var(--text-primary);">
				Privacy Policy
			</h1>
			<p class="text-sm leading-relaxed" style="color: var(--text-muted);">
				Blunderville collects only the minimum data needed to run live chess classrooms, saved
				studies, and coach-managed student accounts.
			</p>
		</section>

		<section
			class="space-y-3 rounded-lg border p-6 shadow-sm text-sm leading-relaxed"
			style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-muted);"
		>
			<h2 class="text-base font-bold" style="color: var(--text-primary);">
				What we store and why
			</h2>
			<ul class="list-disc space-y-2 pl-5">
				<li>
					<strong style="color: var(--text-primary);">Strictly necessary cookies:</strong>
					Signed-in accounts use an HTTP-only session cookie to keep you logged in. Guests joining
					a classroom with a room code receive a signed guest cookie so your display name stays
					consistent across refreshes.
				</li>
				<li>
					<strong style="color: var(--text-primary);">Email-free student accounts:</strong>
					Student accounts created by a coach use a username and password and never require a
					personal email address.
				</li>
				<li>
					<strong style="color: var(--text-primary);">Zero ad or analytics trackers:</strong>
					Blunderville does not load third-party advertising pixels, behavioral analytics scripts, or
					cross-site tracking cookies.
				</li>
				<li>
					<strong style="color: var(--text-primary);">Hosting infrastructure:</strong>
					Application state, prepared lessons, and live classroom rooms are hosted on Cloudflare
					Workers, Cloudflare D1, and Cloudflare Durable Objects.
				</li>
			</ul>
		</section>

		<section
			class="space-y-2 rounded-lg border p-6 shadow-sm text-sm leading-relaxed"
			style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-muted);"
		>
			<h2 class="text-base font-bold" style="color: var(--text-primary);">
				Account and data deletion
			</h2>
			<p>
				To request account removal or data deletion, contact your coach or email
				<a href={`mailto:${CONTACT_EMAIL}`} class="underline" style="color: var(--accent-brand);">
					{CONTACT_EMAIL}
				</a>.
			</p>
		</section>
	</main>
</div>
