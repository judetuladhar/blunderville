<script lang="ts">
	import { ExternalLink, RefreshCw, TrendingUp } from '@lucide/svelte';
	import { normalizeLichessTelemetry } from '$lib/chess/lichessNormalize';
	import type { ChessTempoRatings } from '$lib/types/db';
	import {
		buildChessTempoProfileUrl,
		buildOpeningTreeUrl,
		buildPlatformProfileUrl,
		type ExternalRatingsSnapshot,
		type ExternalRatingStat,
		type PlatformTelemetry,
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
		canPersistLichessCache = false
	}: {
		username: string;
		chesscomUsername: string | null;
		lichessUsername: string | null;
		chesstempoUsername?: string | null;
		chesstempoRatings?: ChessTempoRatings;
		initialTelemetry: ExternalRatingsSnapshot;
		canRefresh?: boolean;
		canPersistLichessCache?: boolean;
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
					body: JSON.stringify({
						username,
						handle,
						ratings: normalized.ratings
					})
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
			const payload = (await res.json()) as {
				telemetry?: ExternalRatingsSnapshot;
				message?: string;
			};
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

	function statusDotStyle(tel: PlatformTelemetry | null): string {
		if (!tel) return 'background-color: var(--text-muted);';
		if (tel.status === 'ok') return 'background-color: var(--accent-action);';
		if (tel.status === 'not_found' || tel.status === 'rate_limited') return 'background-color: #d97706;';
		return 'background-color: var(--text-muted);';
	}

	function statusLabel(tel: PlatformTelemetry | null): string {
		if (!tel) return 'Not Synced';
		if (tel.status === 'ok') return 'Synced';
		if (tel.status === 'not_found') return 'Not Found';
		if (tel.status === 'rate_limited') return 'Syncing';
		return 'Unavailable';
	}

	function getSlotStat(tel: PlatformTelemetry | null, key: TimeControlKey): ExternalRatingStat | null {
		return tel?.ratings.find((r) => r.control === key) ?? null;
	}
</script>

<section
	class="space-y-4 rounded-lg border p-5 shadow-sm"
	style="background-color: var(--bg-card); border-color: var(--border-subtle);"
>
	<div class="flex flex-wrap items-center justify-between gap-2">
		<div class="flex items-center gap-2">
			<TrendingUp class="h-4 w-4" style="color: var(--accent-brand);" aria-hidden="true" />
			<h2 class="text-base font-bold" style="color: var(--text-primary);">
				Platform Ratings
			</h2>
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
				<span>{refreshing ? 'Refreshing...' : 'Refresh Ratings'}</span>
			</button>
		{/if}
	</div>

	{#if refreshError}
		<p role="alert" class="text-xs font-medium text-red-700">{refreshError}</p>
	{/if}

	<div class="grid grid-cols-1 gap-3 lg:grid-cols-3">
		{@render platformCard('lichess', 'Lichess', lichessUsername, telemetry.lichess)}
		{@render platformCard('chesscom', 'Chess.com', chesscomUsername, telemetry.chesscom)}
		{@render chesstempoCard(chesstempoUsername, chesstempoRatings)}
	</div>
</section>

{#snippet platformCard(
	platform: 'lichess' | 'chesscom',
	title: string,
	handle: string | null,
	tel: PlatformTelemetry | null
)}
	<div
		class="flex flex-col justify-between space-y-3 rounded-md border p-4"
		style="background-color: var(--bg-elevated); border-color: var(--border-subtle);"
	>
		<div class="space-y-3">
			<div class="flex items-center justify-between gap-2">
				<div class="min-w-0">
					<p class="text-[11px] font-bold uppercase tracking-wide" style="color: var(--text-muted);">{title}</p>
					<p class="truncate text-sm font-semibold" style="color: var(--text-primary);">
						{handle ?? 'Not linked'}
					</p>
				</div>

				{#if handle}
					<span class="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium" style="color: var(--text-muted);">
						<span class="h-2 w-2 rounded-full" style={statusDotStyle(tel)}></span>
						<span>{statusLabel(tel)}</span>
					</span>
				{/if}
			</div>

			{#if tel?.status === 'ok' && tel.ratings.length > 0}
				<div class="grid grid-cols-2 gap-2">
					{#each SLOT_ORDER as slot (slot.key)}
						{@const stat = getSlotStat(tel, slot.key)}
						<div class="rounded-md border px-2.5 py-1.5" style="background-color: var(--bg-card); border-color: var(--border-subtle);">
							<p class="text-[11px]" style="color: var(--text-muted);">{slot.label}</p>
							{#if stat}
								<p class="font-mono text-sm font-bold" style="color: var(--text-primary);">
									{stat.rating}{#if stat.provisional}<span class="ml-0.5 text-[10px] font-normal" style="color: var(--text-muted);">?</span>{/if}
								</p>
								{#if stat.best}
									<p class="text-[10px]" style="color: var(--text-muted);">Peak {stat.best}</p>
								{/if}
							{:else}
								<p class="font-mono text-sm" style="color: var(--text-muted);">--</p>
							{/if}
						</div>
					{/each}
				</div>
			{:else if tel?.error}
				<p class="text-xs" style="color: var(--text-muted);">{tel.error}</p>
			{/if}
		</div>

		{#if handle}
			<div class="flex flex-wrap gap-2 pt-1 text-xs">
				<a
					href={buildPlatformProfileUrl(platform, handle)}
					target="_blank"
					rel="noopener noreferrer"
					class="bv-btn inline-flex items-center gap-1 rounded-md border px-2.5 py-1 font-medium"
					style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
				>
					<span>{title} Profile</span>
					<ExternalLink class="h-3 w-3" aria-hidden="true" />
				</a>
				<a
					href={buildOpeningTreeUrl(platform, handle)}
					target="_blank"
					rel="noopener noreferrer"
					class="bv-btn inline-flex items-center gap-1 rounded-md border px-2.5 py-1 font-semibold"
					style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--accent-action);"
				>
					<span>OpeningTree</span>
					<ExternalLink class="h-3 w-3" aria-hidden="true" />
				</a>
			</div>
		{/if}
	</div>
{/snippet}

{#snippet chesstempoCard(handle: string | null, ratings: ChessTempoRatings)}
	<div
		class="flex flex-col justify-between space-y-3 rounded-md border p-4"
		style="background-color: var(--bg-elevated); border-color: var(--border-subtle);"
	>
		<div class="space-y-3">
			<div class="flex items-center justify-between gap-2">
				<div class="min-w-0">
					<p class="text-[11px] font-bold uppercase tracking-wide" style="color: var(--text-muted);">ChessTempo</p>
					<p class="truncate text-sm font-semibold" style="color: var(--text-primary);">
						{handle ?? 'Not linked'}
					</p>
				</div>
				{#if handle}
					<span class="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium" style="color: var(--text-muted);">
						<span class="h-2 w-2 rounded-full" style="background-color: var(--accent-action);"></span>
						<span>Linked</span>
					</span>
				{/if}
			</div>

			{#if handle || Object.keys(ratings).length > 0}
				<div class="grid grid-cols-2 gap-2">
					{#each SLOT_ORDER as slot (slot.key)}
						{@const val = ratings[slot.key]}
						<div class="rounded-md border px-2.5 py-1.5" style="background-color: var(--bg-card); border-color: var(--border-subtle);">
							<p class="text-[11px]" style="color: var(--text-muted);">{slot.label}</p>
							<p class="font-mono text-sm font-bold" style={val ? 'color: var(--text-primary);' : 'color: var(--text-muted);'}>
								{val ?? '--'}
							</p>
						</div>
					{/each}
				</div>
			{/if}
		</div>

		{#if handle}
			<div class="flex flex-wrap gap-2 pt-1 text-xs">
				<a
					href={buildChessTempoProfileUrl(handle)}
					target="_blank"
					rel="noopener noreferrer"
					class="bv-btn inline-flex items-center gap-1 rounded-md border px-2.5 py-1 font-medium"
					style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
				>
					<span>ChessTempo Profile</span>
					<ExternalLink class="h-3 w-3" aria-hidden="true" />
				</a>
			</div>
		{/if}
	</div>
{/snippet}
