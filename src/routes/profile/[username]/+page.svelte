<script lang="ts">
	import { Settings } from '@lucide/svelte';
	import PageShellHeader from '$lib/components/layout/PageShellHeader.svelte';
	import ExternalTelemetryPanel from '$lib/components/profile/ExternalTelemetryPanel.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	let roleLabels = $derived.by(() => {
		const list: string[] = [];
		if (data.profile.roles.isAdmin) list.push('Admin');
		if (data.profile.roles.isCoach) list.push('Coach');
		if (data.profile.roles.isStudent) list.push('Student');
		return list;
	});

	let initialChar = $derived((data.profile.displayName || data.profile.username || 'B').trim().charAt(0).toUpperCase());
</script>

<div class="min-h-screen px-4 py-6 sm:px-6">
	<PageShellHeader title={data.profile.displayName} subtitle={`@${data.profile.username}`} />

	<main class="mx-auto mt-6 max-w-5xl space-y-5">
		<section
			class="flex flex-wrap items-center justify-between gap-4 rounded-lg border p-5 shadow-sm"
			style="background-color: var(--bg-card); border-color: var(--border-subtle);"
		>
			<div class="flex min-w-0 items-center gap-4">
				<div
					class="flex h-12 w-12 shrink-0 items-center justify-center rounded-md text-xl font-bold text-[#FFFDF8]"
					style="background-color: var(--accent-brand); font-family: 'Fredoka', sans-serif;"
					aria-hidden="true"
				>
					{initialChar}
				</div>
				<div class="min-w-0 space-y-1">
					<div class="flex flex-wrap items-center gap-3">
						<h2 class="truncate text-xl font-bold" style="color: var(--text-primary);">
							{data.profile.displayName}
						</h2>
						<div class="flex flex-wrap items-center gap-2.5 text-xs font-semibold" style="color: var(--text-muted);">
							{#each roleLabels as role (role)}
								<span class="inline-flex items-center gap-1.5">
									<span class="h-2 w-2 rounded-full" style="background-color: var(--accent-brand);"></span>
									<span>{role}</span>
								</span>
							{/each}
						</div>
					</div>
					{#if data.profile.bio}
						<p class="text-sm" style="color: var(--text-muted);">{data.profile.bio}</p>
					{/if}
				</div>
			</div>

			<div class="flex items-center gap-3">
				{#if data.isSelf}
					<a
						href="/profile"
						class="bv-btn inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold"
						style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
					>
						<Settings class="h-3.5 w-3.5" aria-hidden="true" />
						<span>Edit My Profile</span>
					</a>
				{/if}
			</div>
		</section>

		<ExternalTelemetryPanel
			username={data.profile.username}
			chesscomUsername={data.profile.chesscomUsername}
			lichessUsername={data.profile.lichessUsername}
			chesstempoUsername={data.profile.chesstempoUsername}
			chesstempoRatings={data.profile.chesstempoRatings}
			initialTelemetry={data.profile.telemetry}
			canRefresh={data.canRefresh}
			canPersistLichessCache={data.canPersistLichessCache}
		/>
	</main>
</div>
