<script lang="ts">
	import { page } from '$app/state';
	import { ArrowLeft, ExternalLink, Play } from '@lucide/svelte';
	import ThemeToggle from '$lib/components/ui/ThemeToggle.svelte';

	const GITHUB_REPO_URL = 'https://github.com/judetuladhar/blunderville';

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
				How Blunderville works
			</h1>
			<p class="mt-2 text-sm leading-relaxed" style="color: var(--text-muted);">
				An architectural overview for engineers and recruiters. Blunderville runs as a single
				unified Cloudflare Worker serving SvelteKit 2 SSR, static assets, Cloudflare D1 (SQLite),
				and SQLite-backed Durable Objects for real-time classrooms.
			</p>
			<div class="mt-4 flex flex-wrap items-center gap-3">
				<a
					href="/demo"
					class="bv-btn inline-flex items-center gap-1.5 rounded-md bg-[#185A3F] px-3.5 py-2 text-xs font-semibold text-[#FFFDF8] hover:bg-[#1F6E4E]"
				>
					<Play class="h-3.5 w-3.5" aria-hidden="true" />
					<span>Try interactive demo</span>
				</a>
				<a
					href={GITHUB_REPO_URL}
					target="_blank"
					rel="noopener noreferrer"
					class="bv-btn inline-flex items-center gap-1.5 rounded-md border px-3.5 py-2 text-xs font-semibold"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
				>
					<svg viewBox="0 0 16 16" class="h-3.5 w-3.5 fill-current" aria-hidden="true">
						<path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8" />
					</svg>
					<span>View source on GitHub</span>
					<ExternalLink class="h-3 w-3 opacity-75" aria-hidden="true" />
				</a>
			</div>
		</section>

		<div class="grid grid-cols-1 gap-4 md:grid-cols-2">
			<section
				class="space-y-2 rounded-lg border p-5 shadow-sm"
				style="background-color: var(--bg-card); border-color: var(--border-subtle);"
			>
				<h2 class="text-sm font-bold" style="color: var(--text-primary);">
					1. Authoritative anti-spoiler projection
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
					2. Zero-trust auth and edge context
				</h2>
				<p class="text-xs leading-relaxed" style="color: var(--text-muted);">
					Passwords use Web Crypto PBKDF2-SHA256 (100,000 iterations) with constant-time byte
					comparison. Sessions store SHA-256 token hashes in D1, guest visitors receive
					HMAC-SHA256 signed cookies, Kid Mode locks profile edits behind Guardian passwords,
					platform.cf.timezone drives edge greetings, and security headers preserve 101 WebSocket
					upgrades untouched.
				</p>
			</section>

			<section
				class="space-y-2 rounded-lg border p-5 shadow-sm"
				style="background-color: var(--bg-card); border-color: var(--border-subtle);"
			>
				<h2 class="text-sm font-bold" style="color: var(--text-primary);">
					3. Decoupled chess engine and CORS fallbacks
				</h2>
				<p class="text-xs leading-relaxed" style="color: var(--text-muted);">
					N-ary move trees, multi-game PGN batch imports, PGN/Markdown exports, and board geometry
					live in pure TypeScript shared across Prep Studio, Live Classrooms, Analysis, and /demo. A
					direct 8x8 FEN matrix validator checks king safety while allowing custom Free-Edit
					material, routing fallbacks to single-threaded browser Stockfish and browser-CORS Lichess
					rating and Explorer syncs.
				</p>
			</section>

			<section
				class="space-y-2 rounded-lg border p-5 shadow-sm"
				style="background-color: var(--bg-card); border-color: var(--border-subtle);"
			>
				<h2 class="text-sm font-bold" style="color: var(--text-primary);">
					4. Modular Svelte 5 runes and verification
				</h2>
				<p class="text-xs leading-relaxed" style="color: var(--text-muted);">
					Every Svelte component uses Svelte 5 runes ($state, $derived, $effect, $props) under a
					strict 350-line ceiling and strict TypeScript. In-memory node:sqlite integration tests
					apply the exact production D1 migrations across 19 Vitest suites (111 tests) alongside
					svelte-check and Pull Request merges before every Cloudflare Worker deploy.
				</p>
				<p class="pt-1 text-xs">
					<a
						href={GITHUB_REPO_URL}
						target="_blank"
						rel="noopener noreferrer"
						class="inline-flex items-center gap-1 font-semibold hover:underline"
						style="color: var(--accent-brand);"
					>
						<span>Inspect tests, migrations, and PR history on GitHub</span>
						<ExternalLink class="h-3 w-3" aria-hidden="true" />
					</a>
				</p>
			</section>
		</div>
	</main>
</div>
