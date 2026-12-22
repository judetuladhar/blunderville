<script lang="ts">
	import { ExternalLink } from '@lucide/svelte';
	import { buildOpeningTreeUrl, buildPlatformProfileUrl } from '$lib/types/profile';
	import type { ExternalRatingStat, PlatformTelemetry, TimeControlKey } from '$lib/types/profile';

	let {
		platform,
		title,
		handle,
		telemetry
	}: {
		platform: 'lichess' | 'chesscom';
		title: string;
		handle: string | null;
		telemetry: PlatformTelemetry | null;
	} = $props();

	const SLOT_ORDER: { key: TimeControlKey; label: string }[] = [
		{ key: 'rapid', label: 'Rapid' },
		{ key: 'blitz', label: 'Blitz' },
		{ key: 'bullet', label: 'Bullet' },
		{ key: 'puzzle', label: 'Puzzle' }
	];

	function statusDotStyle(tel: PlatformTelemetry | null): string {
		if (!tel) return 'background-color: var(--text-muted);';
		if (tel.status === 'ok') return 'background-color: var(--accent-action);';
		if (tel.status === 'not_found' || tel.status === 'rate_limited') return 'background-color: #d97706;';
		return 'background-color: var(--text-muted);';
	}

	function statusLabel(tel: PlatformTelemetry | null): string {
		if (!tel) return 'Not synced';
		if (tel.status === 'ok') return 'Synced';
		if (tel.status === 'not_found') return 'Not found';
		if (tel.status === 'rate_limited') return 'Syncing';
		return 'Unavailable';
	}

	function getSlotStat(tel: PlatformTelemetry | null, key: TimeControlKey): ExternalRatingStat | null {
		return tel?.ratings.find((r) => r.control === key) ?? null;
	}
</script>

<div
	class="flex flex-col justify-between space-y-3 rounded-md border p-4"
	style="background-color: var(--bg-elevated); border-color: var(--border-subtle);"
>
	<div class="space-y-3">
		<div class="flex items-center justify-between gap-2">
			<div class="min-w-0">
				<h3 class="text-sm font-bold" style="color: var(--text-primary);">{title}</h3>
				<p class="truncate text-xs" style="color: var(--text-muted);">
					{handle ? `@${handle}` : 'Not linked'}
				</p>
			</div>

			{#if handle}
				<span class="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium" style="color: var(--text-muted);">
					<span class="h-2 w-2 rounded-full" style={statusDotStyle(telemetry)}></span>
					<span>{statusLabel(telemetry)}</span>
				</span>
			{/if}
		</div>

		{#if telemetry?.status === 'ok' && telemetry.ratings.length > 0}
			<div class="overflow-hidden rounded-md border" style="background-color: var(--bg-card); border-color: var(--border-subtle);">
				<table class="w-full text-left text-xs">
					<thead>
						<tr class="border-b text-[11px]" style="border-color: var(--border-subtle); color: var(--text-muted);">
							<th class="px-2.5 py-1.5 font-medium">Mode</th>
							<th class="px-2.5 py-1.5 text-right font-medium">Rating</th>
							<th class="px-2.5 py-1.5 text-right font-medium">Peak</th>
						</tr>
					</thead>
					<tbody>
						{#each SLOT_ORDER as slot (slot.key)}
							{@const stat = getSlotStat(telemetry, slot.key)}
							<tr class="border-b last:border-b-0" style="border-color: var(--border-subtle);">
								<td class="px-2.5 py-1.5 font-medium" style="color: var(--text-primary);">{slot.label}</td>
								<td class="px-2.5 py-1.5 text-right font-mono font-bold" style="color: var(--text-primary);">
									{#if stat}
										{stat.rating}{#if stat.provisional}<span class="ml-0.5 text-[10px] font-normal" style="color: var(--text-muted);">?</span>{/if}
									{:else}
										<span style="color: var(--text-muted);">--</span>
									{/if}
								</td>
								<td class="px-2.5 py-1.5 text-right font-mono text-[11px]" style="color: var(--text-muted);">
									{stat?.best ?? '--'}
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{:else if telemetry?.error}
			<p class="text-xs" style="color: var(--text-muted);">{telemetry.error}</p>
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
				<span>{title}</span>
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
