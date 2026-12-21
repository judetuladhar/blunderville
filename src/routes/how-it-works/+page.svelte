<script lang="ts">
	import { page } from '$app/state';
	import { ArrowLeft, Play } from '@lucide/svelte';
	import ThemeToggle from '$lib/components/ui/ThemeToggle.svelte';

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
	<title>How Blunderville Works</title>
</svelte:head>

<div class="min-h-screen px-4 py-6 sm:px-6">
	<header class="mx-auto flex max-w-4xl items-center justify-between gap-3">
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

	<main class="mx-auto mt-6 max-w-4xl space-y-5">
		<section
			class="rounded-lg border p-6 shadow-sm"
			style="background-color: var(--bg-card); border-color: var(--border-subtle);"
		>
			<h1 class="text-2xl font-bold tracking-tight" style="color: var(--text-primary);">
				How Blunderville Works
			</h1>
			<p class="mt-2 text-sm leading-relaxed" style="color: var(--text-muted);">
				An architectural overview for engineers and recruiters. Blunderville runs as a single
				unified Cloudflare Worker serving SvelteKit SSR, static assets, Cloudflare D1 (SQLite),
				and SQLite-backed Durable Objects for live classrooms.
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

		<div class="grid grid-cols-1 gap-4 md:grid-cols-2">
			<section
				class="space-y-2 rounded-lg border p-5 shadow-sm"
				style="background-color: var(--bg-card); border-color: var(--border-subtle);"
			>
				<h2 class="text-sm font-bold" style="color: var(--text-primary);">
					1. Authoritative Anti-Spoiler Projection
				</h2>
				<p class="text-xs leading-relaxed" style="color: var(--text-muted);">
					Each live classroom runs inside a dedicated Cloudflare Durable Object
					(ClassroomSessionDO) using WebSocket Hibernation and transactional ctx.storage. Before
					broadcasting state to a student socket, projectStateForActor prunes unplayed future
					variations past the coach cursor, strips private coachNotes, and rejects unauthorized
					mutations at the server boundary.
				</p>
			</section>

			<section
				class="space-y-2 rounded-lg border p-5 shadow-sm"
				style="background-color: var(--bg-card); border-color: var(--border-subtle);"
			>
				<h2 class="text-sm font-bold" style="color: var(--text-primary);">
					2. Zero-Trust Auth &amp; Edge Cookies
				</h2>
				<p class="text-xs leading-relaxed" style="color: var(--text-muted);">
					Passwords use Web Crypto PBKDF2-SHA256 (100,000 iterations) with constant-time byte
					comparison. Sessions store SHA-256 token hashes in D1, guest join-code visitors receive
					HMAC-SHA256 signed cookies, and hooks.server.ts enforces nosniff, DENY framing, and
					no-store BFCache headers without mutating 101 WebSocket upgrades.
				</p>
			</section>

			<section
				class="space-y-2 rounded-lg border p-5 shadow-sm"
				style="background-color: var(--bg-card); border-color: var(--border-subtle);"
			>
				<h2 class="text-sm font-bold" style="color: var(--text-primary);">
					3. Decoupled Chess Domain &amp; Local Stockfish
				</h2>
				<p class="text-xs leading-relaxed" style="color: var(--text-muted);">
					All n-ary move trees, PGN header/clock parsing, and board geometry live in pure
					TypeScript modules shared across Prep Studio, Live Classrooms, Analysis, and /demo. A
					direct 8x8 FEN matrix validator checks king safety and rank-1/8 pawn legality while
					allowing custom Free-Edit material, routing fallback evaluation to a single-threaded
					browser Stockfish WebWorker.
				</p>
			</section>

			<section
				class="space-y-2 rounded-lg border p-5 shadow-sm"
				style="background-color: var(--bg-card); border-color: var(--border-subtle);"
			>
				<h2 class="text-sm font-bold" style="color: var(--text-primary);">
					4. Modular Svelte 5 Runes &amp; Verification
				</h2>
				<p class="text-xs leading-relaxed" style="color: var(--text-muted);">
					Every Svelte component uses Svelte 5 runes ($state, $derived, $effect, $props) under a
					strict 350-line ceiling and strict TypeScript. In-memory node:sqlite integration tests
					apply the exact production D1 migrations across 19 Vitest suites alongside svelte-check
					and Cloudflare dry-run checks before every deploy.
				</p>
			</section>
		</div>
	</main>
</div>
