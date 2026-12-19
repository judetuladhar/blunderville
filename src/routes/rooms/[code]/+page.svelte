<script lang="ts">
	import { Activity, ArrowLeft, Radio, Users } from '@lucide/svelte';
	import ThemeToggle from '$lib/components/ui/ThemeToggle.svelte';
	import { ClassroomSocketClient } from '$lib/live/classroomSocket.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const socket = new ClassroomSocketClient();
	let guestNameInput = $state('');

	$effect(() => {
		guestNameInput = data.actor.displayName;
		socket.connect(data.room.joinCode);
		return () => {
			socket.disconnect();
		};
	});

	function handleRename(event: SubmitEvent): void {
		event.preventDefault();
		socket.updateGuestName(guestNameInput);
	}
</script>

<div class="min-h-screen px-4 py-5 sm:px-6">
	<header class="mx-auto grid max-w-4xl grid-cols-[1fr_auto_1fr] items-center gap-3">
		<div class="justify-self-start">
			<a
				href={data.actor.kind === 'user' ? '/dashboard' : '/'}
				class="bv-btn inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium"
				style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
			>
				<ArrowLeft class="h-4 w-4" aria-hidden="true" />
				<span>{data.actor.kind === 'user' ? 'Dashboard' : 'Home'}</span>
			</a>
		</div>

		<div class="text-center">
			<h1 class="text-lg font-bold" style="color: var(--text-primary);">{data.room.title}</h1>
			<p class="font-mono text-xs font-semibold tracking-widest" style="color: var(--accent-brand);">
				{data.room.joinCode}
			</p>
		</div>

		<div class="justify-self-end">
			<ThemeToggle />
		</div>
	</header>

	<main class="mx-auto mt-6 grid max-w-4xl grid-cols-1 gap-5 md:grid-cols-2">
		<section
			class="rounded-lg border p-5 shadow-sm"
			style="background-color: var(--bg-card); border-color: var(--border-subtle);"
		>
			<div class="flex items-center justify-between gap-2">
				<div class="flex items-center gap-2">
					<Radio class="h-4 w-4" style="color: var(--accent-action);" aria-hidden="true" />
					<h2 class="text-base font-semibold" style="color: var(--text-primary);">Live Connection</h2>
				</div>

				<span
					class="rounded-md border px-2 py-0.5 text-xs font-semibold capitalize"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
				>
					{socket.status.replaceAll('_', ' ')}
				</span>
			</div>

			{#if data.room.description}
				<p class="mt-2 text-sm" style="color: var(--text-muted);">{data.room.description}</p>
			{/if}

			{#if socket.status === 'unsupported_dev_mode'}
				<p
					class="mt-3 rounded-md border px-3 py-2 text-xs"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-muted);"
				>
					Live Durable Object WebSockets run under <code class="font-mono">npm run preview</code> (wrangler dev) rather than <code class="font-mono">vite dev</code>.
				</p>
			{/if}

			<div class="mt-4 flex flex-wrap items-center gap-3">
				<button
					type="button"
					disabled={socket.status !== 'connected'}
					onclick={() => socket.sendPing()}
					class="bv-btn inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-sm font-semibold text-[#FFFDF8] cursor-pointer disabled:opacity-50"
					style="background-color: var(--accent-action);"
				>
					<Activity class="h-4 w-4" aria-hidden="true" />
					<span>Send Ping</span>
				</button>

				{#if socket.latencyMs !== null}
					<span class="font-mono text-xs" style="color: var(--text-muted);">
						Round-trip: {socket.latencyMs} ms
					</span>
				{/if}
			</div>

			{#if data.actor.kind === 'guest'}
				<form onsubmit={handleRename} class="mt-5 border-t pt-4" style="border-color: var(--border-subtle);">
					<label for="guest-live-name" class="block text-xs font-medium" style="color: var(--text-muted);">
						Update Guest Display Name
					</label>
					<div class="mt-1.5 flex gap-2">
						<input
							id="guest-live-name"
							bind:value={guestNameInput}
							maxlength="32"
							class="w-full rounded-md border px-3 py-1.5 text-sm"
							style="background-color: var(--bg-canvas); border-color: var(--border-subtle); color: var(--text-primary);"
						/>
						<button
							type="submit"
							disabled={socket.status !== 'connected'}
							class="bv-btn shrink-0 rounded-md border px-3 py-1.5 text-xs font-medium cursor-pointer disabled:opacity-50"
							style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
						>
							Rename
						</button>
					</div>
				</form>
			{/if}

			{#if socket.lastError}
				<p role="alert" class="mt-3 text-xs" style="color: var(--text-primary);">{socket.lastError}</p>
			{/if}
		</section>

		<section
			class="rounded-lg border p-5 shadow-sm"
			style="background-color: var(--bg-card); border-color: var(--border-subtle);"
		>
			<div class="flex items-center gap-2">
				<Users class="h-4 w-4" style="color: var(--accent-brand);" aria-hidden="true" />
				<h2 class="text-base font-semibold" style="color: var(--text-primary);">
					Connected Participants ({socket.participants.length})
				</h2>
			</div>

			{#if socket.participants.length > 0}
				<ul class="mt-4 space-y-2">
					{#each socket.participants as participant (participant.actorId)}
						<li
							class="flex items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm"
							style="background-color: var(--bg-canvas); border-color: var(--border-subtle);"
						>
							<span class="truncate font-medium" style="color: var(--text-primary);">
								{participant.displayName}
								{#if participant.actorId === data.actor.id}
									<span class="ml-1 text-xs" style="color: var(--text-muted);">(you)</span>
								{/if}
							</span>
							<span
								class="shrink-0 rounded-md border px-2 py-0.5 text-xs font-medium capitalize"
								style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--accent-brand);"
							>
								{participant.roleInRoom}
							</span>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="mt-4 text-sm" style="color: var(--text-muted);">
					You are viewing as <strong>{data.actor.displayName}</strong> ({data.roleInRoom}).
				</p>
			{/if}
		</section>
	</main>
</div>
