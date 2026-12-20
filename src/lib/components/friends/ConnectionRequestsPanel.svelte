<script lang="ts">
	import { enhance } from '$app/forms';
	import { Check, Inbox, Send, UserPlus, X } from '@lucide/svelte';
	import type { ConnectionRequestKind } from '$lib/types/db';
	import type { IncomingConnectionRequest, OutgoingConnectionRequest } from '$lib/types/friends';

	let {
		prefillCode = '',
		kidModeEnabled = false,
		incomingRequests,
		outgoingRequests,
		requestError = null,
		requestMessage = null
	}: {
		prefillCode?: string;
		kidModeEnabled?: boolean;
		incomingRequests: IncomingConnectionRequest[];
		outgoingRequests: OutgoingConnectionRequest[];
		requestError?: string | null;
		requestMessage?: string | null;
	} = $props();

	let identifier = $state('');
	let kind = $state<ConnectionRequestKind>('friend');
	let syncedPrefill = $state('');

	$effect(() => {
		if (prefillCode && syncedPrefill !== prefillCode) {
			syncedPrefill = prefillCode;
			identifier = prefillCode;
		}
	});
</script>

<aside class="space-y-4">
	<section
		class="space-y-3 rounded-lg border p-4 shadow-sm"
		style="background-color: var(--bg-card); border-color: var(--border-subtle);"
	>
		<div class="flex items-center gap-2">
			<UserPlus class="h-4 w-4" style="color: var(--accent-action);" aria-hidden="true" />
			<h2 class="text-sm font-bold" style="color: var(--text-primary);">Add Connection</h2>
		</div>

		<form method="POST" action="?/sendRequest" use:enhance class="space-y-2.5 text-xs">
			<input
				name="identifier"
				type="text"
				required
				bind:value={identifier}
				placeholder="BV... Connect Code or @username"
				aria-label="Connect code or username"
				class="w-full rounded-md border px-3 py-1.5 text-xs"
				style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
			/>

			<div class="grid grid-cols-2 gap-1 rounded-md border p-0.5" style="background-color: var(--bg-elevated); border-color: var(--border-subtle);">
				{#each [['friend', 'Friend'], ['coach_student', 'Coach / Student']] as [k, label] (k)}
					<button
						type="button"
						onclick={() => (kind = k as ConnectionRequestKind)}
						class="rounded-md px-2 py-1 text-[11px] font-semibold cursor-pointer"
						style={kind === k
							? 'background-color: var(--bg-card); color: var(--text-primary);'
							: 'color: var(--text-muted);'}
					>
						{label}
					</button>
				{/each}
			</div>
			<input type="hidden" name="kind" value={kind} />

			{#if kidModeEnabled && kind === 'coach_student'}
				<input
					name="guardianPassword"
					type="password"
					required
					placeholder="Adult / Guardian password"
					class="w-full rounded-md border px-3 py-1.5 text-xs"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
				/>
			{/if}

			<button
				type="submit"
				class="bv-btn w-full rounded-md px-3 py-1.5 text-xs font-semibold text-[#FFFDF8] cursor-pointer"
				style="background-color: var(--accent-action);"
			>
				Send Request
			</button>
		</form>

		{#if requestError}
			<p role="alert" class="text-xs font-medium text-red-700">{requestError}</p>
		{:else if requestMessage}
			<p class="text-xs font-medium" style="color: var(--accent-action);">{requestMessage}</p>
		{/if}
	</section>

	<section
		class="space-y-3 rounded-lg border p-4 shadow-sm"
		style="background-color: var(--bg-card); border-color: var(--border-subtle);"
	>
		<div class="flex items-center gap-2">
			<Inbox class="h-4 w-4" style="color: var(--accent-brand);" aria-hidden="true" />
			<h2 class="text-sm font-bold" style="color: var(--text-primary);">
				Incoming ({incomingRequests.length})
			</h2>
		</div>

		{#if incomingRequests.length === 0}
			<p class="text-xs" style="color: var(--text-muted);">No pending requests.</p>
		{:else}
			<ul class="space-y-2">
				{#each incomingRequests as req (req.id)}
					<li class="space-y-2 rounded-md border p-2.5 text-xs" style="background-color: var(--bg-elevated); border-color: var(--border-subtle);">
						<div class="flex items-center justify-between gap-2">
							<div class="min-w-0">
								<p class="truncate font-semibold" style="color: var(--text-primary);">{req.requesterDisplayName}</p>
								<p class="truncate text-[11px]" style="color: var(--text-muted);">@{req.requesterUsername}</p>
							</div>
							<span class="inline-flex items-center gap-1 text-[11px] font-medium" style="color: var(--text-muted);">
								<span class="h-1.5 w-1.5 rounded-full" style="background-color: var(--accent-brand);"></span>
								<span>{req.kind === 'coach_student' ? 'Coach link' : 'Friend'}</span>
							</span>
						</div>
						<div class="flex items-center gap-1.5">
							<form method="POST" action="?/acceptRequest" use:enhance class="flex flex-1 items-center gap-1">
								<input type="hidden" name="requestId" value={req.id} />
								{#if kidModeEnabled && req.kind === 'coach_student'}
									<input
										name="guardianPassword"
										type="password"
										required
										placeholder="Guardian pw"
										class="min-w-0 flex-1 rounded-md border px-2 py-1 text-[11px]"
										style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
									/>
								{/if}
								<button type="submit" class="bv-btn inline-flex flex-1 items-center justify-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-[#FFFDF8] cursor-pointer" style="background-color: var(--accent-action);">
									<Check class="h-3 w-3" aria-hidden="true" /><span>Accept</span>
								</button>
							</form>
							<form method="POST" action="?/declineRequest" use:enhance>
								<input type="hidden" name="requestId" value={req.id} />
								<button type="submit" class="bv-btn inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium cursor-pointer" style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-muted);">
									<X class="h-3 w-3" aria-hidden="true" /><span>Decline</span>
								</button>
							</form>
						</div>
					</li>
				{/each}
			</ul>
		{/if}

		{#if outgoingRequests.length > 0}
			<div class="space-y-2 border-t pt-3" style="border-color: var(--border-subtle);">
				<div class="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide" style="color: var(--text-muted);">
					<Send class="h-3 w-3" aria-hidden="true" />
					<span>Sent ({outgoingRequests.length})</span>
				</div>
				<ul class="space-y-1.5">
					{#each outgoingRequests as out (out.id)}
						<li class="flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-xs" style="background-color: var(--bg-elevated); border-color: var(--border-subtle);">
							<span class="truncate" style="color: var(--text-primary);">@{out.targetUsername}</span>
							<form method="POST" action="?/cancelRequest" use:enhance>
								<input type="hidden" name="requestId" value={out.id} />
								<button type="submit" class="text-[11px] font-medium underline cursor-pointer" style="color: var(--text-muted);">
									Cancel
								</button>
							</form>
						</li>
					{/each}
				</ul>
			</div>
		{/if}
	</section>
</aside>
