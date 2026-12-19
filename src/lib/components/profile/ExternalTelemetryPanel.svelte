<script lang="ts">
	import { ExternalLink, RefreshCw, TrendingUp } from '@lucide/svelte';
	import {
		buildOpeningTreeUrl,
		buildPlatformProfileUrl,
		type ExternalRatingsSnapshot,
		type PlatformTelemetry,
		type RatingSeries
	} from '$lib/types/profile';
	import RatingHistoryChart from './RatingHistoryChart.svelte';

	let {
		username,
		chesscomUsername,
		lichessUsername,
		initialTelemetry,
		canRefresh = false
	}: {
		username: string;
		chesscomUsername: string | null;
		lichessUsername: string | null;
		initialTelemetry: ExternalRatingsSnapshot;
		canRefresh?: boolean;
	} = $props();

	let telemetry = $state<ExternalRatingsSnapshot>({ lichess: null, chesscom: null, peakElo: null });
	let refreshing = $state(false);
	let refreshError = $state<string | null>(null);
	let syncedKey = $state('');

	$effect(() => {
		const nextKey = `${username}:${lichessUsername ?? ''}:${chesscomUsername ?? ''}:${initialTelemetry.lichess?.fetchedAt ?? ''}:${initialTelemetry.chesscom?.fetchedAt ?? ''}`;
		if (syncedKey !== nextKey) {
			syncedKey = nextKey;
			telemetry = initialTelemetry;
			refreshError = null;
		}
	});

	let allSeries = $derived.by<RatingSeries[]>(() => {
		const out: RatingSeries[] = [];
		if (telemetry.lichess?.series) out.push(...telemetry.lichess.series);
		if (telemetry.chesscom?.series) out.push(...telemetry.chesscom.series);
		return out;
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
		} catch {
			refreshError = 'Network error while refreshing ratings.';
		} finally {
			refreshing = false;
		}
	}

	function statusDotStyle(tel: PlatformTelemetry | null): string {
		if (!tel) return 'background-color: var(--text-muted);';
		if (tel.status === 'ok') return 'background-color: var(--accent-action);';
		if (tel.status === 'not_found') return 'background-color: #d97706;';
		return 'background-color: var(--text-muted);';
	}

	function statusLabel(tel: PlatformTelemetry | null): string {
		if (!tel) return 'Not Synced';
		if (tel.status === 'ok') return 'Synced';
		if (tel.status === 'not_found') return 'Not Found';
		return 'Unavailable';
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
				Chess.com &amp; Lichess Ratings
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

	<div class="grid grid-cols-1 gap-3 md:grid-cols-2">
		{@render platformCard('lichess', 'Lichess', lichessUsername, telemetry.lichess)}
		{@render platformCard('chesscom', 'Chess.com', chesscomUsername, telemetry.chesscom)}
	</div>

	{#if allSeries.length > 0}
		<div class="border-t pt-4" style="border-color: var(--border-subtle);">
			<RatingHistoryChart seriesList={allSeries} />
		</div>
	{/if}
</section>

{#snippet platformCard(
	platform: 'lichess' | 'chesscom',
	title: string,
	handle: string | null,
	tel: PlatformTelemetry | null
)}
	<div
		class="space-y-3 rounded-md border p-4"
		style="background-color: var(--bg-elevated); border-color: var(--border-subtle);"
	>
		<div class="flex items-center justify-between gap-2">
			<div>
				<p class="text-xs font-bold uppercase tracking-wide" style="color: var(--text-muted);">
					{title}
				</p>
				<p class="text-sm font-semibold" style="color: var(--text-primary);">
					{handle ?? 'Not linked'}
				</p>
			</div>

			{#if handle}
				<span class="inline-flex items-center gap-1.5 text-xs font-medium" style="color: var(--text-muted);">
					<span class="h-2 w-2 rounded-full" style={statusDotStyle(tel)}></span>
					<span>{statusLabel(tel)}</span>
				</span>
			{/if}
		</div>

		{#if tel?.status === 'ok' && tel.ratings.length > 0}
			<div class="grid grid-cols-2 gap-2">
				{#each tel.ratings.slice(0, 4) as item (item.control)}
					<div
						class="rounded-md border px-2.5 py-1.5"
						style="background-color: var(--bg-card); border-color: var(--border-subtle);"
					>
						<p class="text-[11px]" style="color: var(--text-muted);">{item.label}</p>
						<p class="font-mono text-sm font-bold" style="color: var(--text-primary);">
							{item.rating}
						</p>
					</div>
				{/each}
			</div>
		{:else if tel?.error}
			<p class="text-xs" style="color: var(--text-muted);">{tel.error}</p>
		{/if}

		{#if handle}
			<div class="flex flex-wrap gap-2 pt-1 text-xs">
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
			</div>
		{/if}
	</div>
{/snippet}
