<script lang="ts">
	import { ExternalLink, RefreshCw, TrendingUp } from '@lucide/svelte';
	import { normalizeLichessTelemetry } from '$lib/chess/lichessNormalize';
	import PlatformRatingCard from '$lib/components/profile/PlatformRatingCard.svelte';
	import type { ChessTempoRatings } from '$lib/types/db';
	import {
		buildChessTempoProfileUrl,
		type ExternalRatingsSnapshot,
		type TimeControlKey
	} from '$lib/types/profile';

	let {
		username,
		chesscomUsername,
		lichessUsername,
		chesstempoUsername = null,
		chesstempoRatings = {},
		initialTelemetry,
		canRefresh = false,
		canPersistLichessCache = false,
		onOpenEdit
	}: {
		username: string;
		chesscomUsername: string | null;
		lichessUsername: string | null;
		chesstempoUsername?: string | null;
		chesstempoRatings?: ChessTempoRatings;
		initialTelemetry: ExternalRatingsSnapshot;
		canRefresh?: boolean;
		canPersistLichessCache?: boolean;
		onOpenEdit?: () => void;
	} = $props();

	let telemetry = $state<ExternalRatingsSnapshot>({ lichess: null, chesscom: null, peakElo: null });
	let refreshing = $state(false);
	let refreshError = $state<string | null>(null);
	let syncedKey = $state('');
	let corsAttemptedHandle = $state('');

	const SLOT_ORDER: Array<{ key: TimeControlKey; label: string }> = [
		{ key: 'rapid', label: 'Rapid' },
		{ key: 'blitz', label: 'Blitz' },
		{ key: 'bullet', label: 'Bullet' },
		{ key: 'puzzle', label: 'Puzzle' }
	];

	async function fetchLichessFromBrowser(handle: string): Promise<void> {
		const clean = handle.trim().toLowerCase();
		if (!clean || typeof fetch !== 'function') return;
		try {
			const userRes = await fetch(`https://lichess.org/api/user/${encodeURIComponent(clean)}`, {
				headers: { Accept: 'application/json' }
			});
			if (userRes.status === 404) {
				telemetry = {
					...telemetry,
					lichess: {
						platform: 'lichess',
						handle,
						status: 'not_found',
						ratings: [],
						series: [],
						fetchedAt: new Date().toISOString(),
						error: 'Lichess account not found.'
					}
				};
				return;
			}
			if (!userRes.ok) return;

			const userPayload = await userRes.json();
			let historyPayload: unknown = [];
			try {
				const histRes = await fetch(
					`https://lichess.org/api/user/${encodeURIComponent(clean)}/rating-history`,
					{ headers: { Accept: 'application/json' } }
				);
				if (histRes.ok) historyPayload = await histRes.json();
			} catch {
				// Optional history
			}

			const normalized = normalizeLichessTelemetry(handle, userPayload, historyPayload);
			telemetry = { ...telemetry, lichess: normalized };

			if (canPersistLichessCache) {
				await fetch('/api/profile/lichess-cache', {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({ username, handle, ratings: normalized.ratings })
				}).catch(() => undefined);
			}
		} catch {
			// Ignore browser network failures
		}
	}

	$effect(() => {
		const nextKey = `${username}:${lichessUsername ?? ''}:${chesscomUsername ?? ''}:${initialTelemetry.lichess?.fetchedAt ?? ''}:${initialTelemetry.chesscom?.fetchedAt ?? ''}`;
		if (syncedKey !== nextKey) {
			syncedKey = nextKey;
			telemetry = initialTelemetry;
			refreshError = null;
		}
	});

	$effect(() => {
		const handle = lichessUsername?.trim() ?? '';
		if (!handle || corsAttemptedHandle === handle.toLowerCase()) return;
		const status = telemetry.lichess?.status;
		if (!telemetry.lichess || status === 'rate_limited' || status === 'unavailable') {
			corsAttemptedHandle = handle.toLowerCase();
			void fetchLichessFromBrowser(handle);
		}
	});

	async function handleRefresh(): Promise<void> {
		if (refreshing) return;
		refreshing = true;
		refreshError = null;
		try {
			const res = await fetch('/api/profile/ratings', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ username })
			});
			const payload = (await res.json()) as { telemetry?: ExternalRatingsSnapshot; message?: string };
			if (!res.ok || !payload.telemetry) {
				refreshError = payload.message ?? 'Could not refresh external ratings.';
				return;
			}
			telemetry = payload.telemetry;

			if (
				lichessUsername &&
				(!payload.telemetry.lichess ||
					payload.telemetry.lichess.status === 'rate_limited' ||
					payload.telemetry.lichess.status === 'unavailable')
			) {
				await fetchLichessFromBrowser(lichessUsername);
			}
		} catch {
			refreshError = 'Network error while refreshing ratings.';
		} finally {
			refreshing = false;
		}
	}
</script>

<section
	class="space-y-4 rounded-lg border p-5 shadow-sm"
	style="background-color: var(--bg-card); border-color: var(--border-subtle);"
>
	<div class="flex flex-wrap items-center justify-between gap-2">
		<div class="flex items-center gap-2">
			<TrendingUp class="h-4 w-4" style="color: var(--accent-brand);" aria-hidden="true" />
			<h2 class="text-base font-bold" style="color: var(--text-primary);">Platform ratings</h2>
		</div>

		{#if canRefresh && (chesscomUsername || lichessUsername)}
			<button
				type="button"
				disabled={refreshing}
				onclick={handleRefresh}
				class="bv-btn inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-60"
				style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
			>
				<RefreshCw class={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
				<span>{refreshing ? 'Refreshing...' : 'Refresh ratings'}</span>
			</button>
		{/if}
	</div>

	{#if refreshError}
		<p role="alert" class="text-xs font-medium text-red-700">{refreshError}</p>
	{/if}

	<div class="grid grid-cols-1 gap-3 md:grid-cols-2">
		<PlatformRatingCard platform="lichess" title="Lichess" handle={lichessUsername} telemetry={telemetry.lichess} />
		<PlatformRatingCard platform="chesscom" title="Chess.com" handle={chesscomUsername} telemetry={telemetry.chesscom} />
	</div>

	<div
		class="flex flex-wrap items-center justify-between gap-3 rounded-md border px-4 py-3 text-xs"
		style="background-color: var(--bg-elevated); border-color: var(--border-subtle);"
	>
		<div class="min-w-0 space-y-0.5">
			<div class="flex items-center gap-2">
				<span class="font-bold" style="color: var(--text-primary);">ChessTempo</span>
				<span style="color: var(--text-muted);">{chesstempoUsername ? `@${chesstempoUsername}` : 'Not linked'}</span>
			</div>
			{#if chesstempoUsername || Object.keys(chesstempoRatings).length > 0}
				<div class="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono" style="color: var(--text-primary);">
					{#each SLOT_ORDER as slot (slot.key)}
						<span>
							<span class="font-sans text-[11px]" style="color: var(--text-muted);">{slot.label}:</span>
							<strong>{chesstempoRatings[slot.key] ?? '--'}</strong>
						</span>
					{/each}
				</div>
			{/if}
		</div>

		{#if chesstempoUsername}
			<a
				href={buildChessTempoProfileUrl(chesstempoUsername)}
				target="_blank"
				rel="noopener noreferrer"
				class="bv-btn inline-flex items-center gap-1 rounded-md border px-2.5 py-1 font-medium"
				style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
			>
				<span>ChessTempo</span>
				<ExternalLink class="h-3 w-3" aria-hidden="true" />
			</a>
		{:else if onOpenEdit}
			<button
				type="button"
				onclick={onOpenEdit}
				class="bv-btn rounded-md border px-2.5 py-1 font-medium cursor-pointer"
				style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
			>
				Link in settings
			</button>
		{/if}
	</div>
</section>
