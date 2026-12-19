<script lang="ts">
	import { enhance } from '$app/forms';
	import { Check, Copy, KeyRound, Lock, ShieldAlert } from '@lucide/svelte';
	import type { User } from '$lib/types/db';

	let {
		user,
		guardianPassword = '',
		issuedRecoveryKey = null,
		safetyMessage = null,
		safetyError = null
	}: {
		user: User;
		guardianPassword?: string;
		issuedRecoveryKey?: string | null;
		safetyMessage?: string | null;
		safetyError?: string | null;
	} = $props();

	let copiedKey = $state(false);

	async function copyRecoveryKey(): Promise<void> {
		if (!issuedRecoveryKey) return;
		try {
			await navigator.clipboard.writeText(issuedRecoveryKey);
			copiedKey = true;
			setTimeout(() => (copiedKey = false), 1500);
		} catch {
			// Clipboard unavailable
		}
	}
</script>

<div class="grid grid-cols-1 gap-5 lg:grid-cols-2">
	<section
		class="space-y-4 rounded-lg border p-5 shadow-sm"
		style="background-color: var(--bg-card); border-color: var(--border-subtle);"
	>
		<div class="flex items-center justify-between gap-2">
			<div class="flex items-center gap-2">
				<KeyRound class="h-4 w-4" style="color: var(--accent-brand);" aria-hidden="true" />
				<h2 class="text-base font-bold" style="color: var(--text-primary);">
					Account Recovery Key
				</h2>
			</div>
			<span class="inline-flex items-center gap-1.5 text-xs font-semibold" style="color: var(--text-muted);">
				<span
					class="h-2 w-2 rounded-full"
					style={user.hasRecoveryKey
						? 'background-color: var(--accent-action);'
						: 'background-color: var(--text-muted);'}
				></span>
				<span>{user.hasRecoveryKey ? 'Active' : 'Not Set'}</span>
			</span>
		</div>

		<p class="text-xs" style="color: var(--text-muted);">
			Generate a printable backup key to reset your password from the login page if you forget it. Only its cryptographic hash is stored.
		</p>

		{#if issuedRecoveryKey}
			<div
				class="space-y-2 rounded-md border p-3"
				style="background-color: var(--bg-elevated); border-color: var(--accent-action);"
			>
				<p class="text-[11px] font-bold uppercase tracking-wide" style="color: var(--accent-action);">
					Save This Key Now (Shown Once)
				</p>
				<div class="flex items-center justify-between gap-2">
					<code class="font-mono text-sm font-bold tracking-wider" style="color: var(--text-primary);">
						{issuedRecoveryKey}
					</code>
					<button
						type="button"
						onclick={copyRecoveryKey}
						class="bv-btn inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-semibold cursor-pointer"
						style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
					>
						{#if copiedKey}
							<Check class="h-3 w-3" aria-hidden="true" /><span>Copied</span>
						{:else}
							<Copy class="h-3 w-3" aria-hidden="true" /><span>Copy</span>
						{/if}
					</button>
				</div>
			</div>
		{/if}

		<form method="POST" action="?/regenerateRecoveryKey" use:enhance>
			<input type="hidden" name="guardianPassword" value={guardianPassword} />
			<button
				type="submit"
				class="bv-btn rounded-md px-4 py-2 text-xs font-semibold text-[#FFFDF8] cursor-pointer"
				style="background-color: var(--accent-brand);"
			>
				{user.hasRecoveryKey ? 'Regenerate Recovery Key' : 'Generate Recovery Key'}
			</button>
		</form>
	</section>

	<section
		class="space-y-4 rounded-lg border p-5 shadow-sm"
		style="background-color: var(--bg-card); border-color: var(--border-subtle);"
	>
		<div class="flex items-center justify-between gap-2">
			<div class="flex items-center gap-2">
				<ShieldAlert class="h-4 w-4" style="color: var(--accent-brand);" aria-hidden="true" />
				<h2 class="text-base font-bold" style="color: var(--text-primary);">
					Kid / Guardian Safety Mode
				</h2>
			</div>
			<span class="inline-flex items-center gap-1.5 text-xs font-semibold" style="color: var(--text-muted);">
				<span
					class="h-2 w-2 rounded-full"
					style={user.kidModeEnabled ? 'background-color: #d97706;' : 'background-color: var(--text-muted);'}
				></span>
				<span>{user.kidModeEnabled ? 'Locked' : 'Off'}</span>
			</span>
		</div>

		<p class="text-xs" style="color: var(--text-muted);">
			When enabled, changing profile handles, passwords, or coach reset permissions requires the Adult/Guardian password.
		</p>

		{#if safetyError}
			<p role="alert" class="text-xs font-medium text-red-700">{safetyError}</p>
		{:else if safetyMessage}
			<p class="text-xs font-medium" style="color: var(--accent-action);">{safetyMessage}</p>
		{/if}

		{#if user.kidModeEnabled}
			<form method="POST" action="?/disableKidMode" use:enhance class="space-y-3 text-xs">
				<input type="hidden" name="guardianPassword" value={guardianPassword} />
				<button
					type="submit"
					class="bv-btn inline-flex items-center gap-1.5 rounded-md border px-3.5 py-2 text-xs font-semibold cursor-pointer"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
				>
					<Lock class="h-3.5 w-3.5" aria-hidden="true" />
					<span>Disable Kid Mode</span>
				</button>
			</form>
		{:else}
			<form method="POST" action="?/enableKidMode" use:enhance class="space-y-2.5 text-xs">
				<div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
					<div class="space-y-1">
						<label for="guardian-pw" class="block font-semibold" style="color: var(--text-primary);">
							Adult / Guardian Password
						</label>
						<input
							id="guardian-pw"
							name="guardianPassword"
							type="password"
							required
							minlength="8"
							placeholder="At least 8 chars"
							class="w-full rounded-md border px-3 py-1.5 text-sm"
							style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
						/>
					</div>
					<div class="space-y-1">
						<label for="guardian-pw-confirm" class="block font-semibold" style="color: var(--text-primary);">
							Confirm Password
						</label>
						<input
							id="guardian-pw-confirm"
							name="confirmGuardianPassword"
							type="password"
							required
							minlength="8"
							class="w-full rounded-md border px-3 py-1.5 text-sm"
							style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
						/>
					</div>
				</div>
				<button
					type="submit"
					class="bv-btn rounded-md px-4 py-2 text-xs font-semibold text-[#FFFDF8] cursor-pointer"
					style="background-color: var(--accent-action);"
				>
					Enable Kid Mode Lock
				</button>
			</form>
		{/if}
	</section>
</div>
