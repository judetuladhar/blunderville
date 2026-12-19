<script lang="ts">
	import { enhance } from '$app/forms';
	import { ArrowRight, KeyRound, LogIn } from '@lucide/svelte';

	export interface EntryFormState {
		mode?: 'login' | 'join' | 'recover';
		error?: string;
		success?: string;
		username?: string;
		code?: string;
		displayName?: string;
	}

	let { form }: { form: EntryFormState | null } = $props();

	let mode = $state<'login' | 'join' | 'recover'>('login');
	let codeValue = $state('');
	let submitting = $state(false);

	$effect(() => {
		if (form?.mode) {
			mode = form.mode;
		}
		if (typeof form?.code === 'string') {
			codeValue = form.code;
		}
	});

	function handleCodeInput(event: Event): void {
		const target = event.currentTarget as HTMLInputElement;
		codeValue = target.value.toUpperCase();
	}
</script>

<section
	class="w-full rounded-lg border p-6 shadow-sm"
	style="background-color: var(--bg-card); border-color: var(--border-subtle);"
	aria-label="Sign in or join a classroom"
>
	<!-- Segmented mode switcher -->
	<div
		class="grid grid-cols-2 gap-1 rounded-md border p-1"
		style="background-color: var(--bg-elevated); border-color: var(--border-subtle);"
		role="tablist"
		aria-label="Entry mode"
	>
		<button
			type="button"
			role="tab"
			aria-selected={mode === 'login'}
			onclick={() => (mode = 'login')}
			class="bv-btn flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium cursor-pointer"
			style={mode === 'login'
				? 'background-color: var(--bg-card); color: var(--text-primary); box-shadow: 0 1px 2px rgba(0,0,0,0.08);'
				: 'color: var(--text-muted);'}
		>
			<LogIn class="h-4 w-4" aria-hidden="true" />
			<span>Log In</span>
		</button>
		<button
			type="button"
			role="tab"
			aria-selected={mode === 'join'}
			onclick={() => (mode = 'join')}
			class="bv-btn flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium cursor-pointer"
			style={mode === 'join'
				? 'background-color: var(--bg-card); color: var(--text-primary); box-shadow: 0 1px 2px rgba(0,0,0,0.08);'
				: 'color: var(--text-muted);'}
		>
			<KeyRound class="h-4 w-4" aria-hidden="true" />
			<span>Join with Code</span>
		</button>
	</div>

	{#if form?.error && form.mode === mode}
		<div
			role="alert"
			class="mt-4 rounded-md border px-3 py-2.5 text-sm"
			style="background-color: var(--bg-elevated); border-color: var(--text-primary); color: var(--text-primary);"
		>
			{form.error}
		</div>
	{/if}
	{#if form?.success && mode === 'login'}
		<div
			class="mt-4 rounded-md border px-3 py-2.5 text-sm font-medium"
			style="background-color: var(--bg-elevated); border-color: var(--accent-action); color: var(--accent-action);"
		>
			{form.success}
		</div>
	{/if}

	{#if mode === 'login'}
		<form
			method="POST"
			action="?/login"
			class="mt-5 space-y-4"
			use:enhance={() => {
				submitting = true;
				return async ({ update }) => {
					submitting = false;
					await update();
				};
			}}
		>
			<div>
				<label for="login-username" class="block text-sm font-medium" style="color: var(--text-primary);">
					Username
				</label>
				<input
					id="login-username"
					name="username"
					type="text"
					autocomplete="username"
					required
					value={form?.username ?? ''}
					placeholder="coach_jude"
					class="bv-input mt-1.5 w-full rounded-md border px-3 py-2 text-sm"
					style="background-color: var(--bg-canvas); border-color: var(--border-subtle); color: var(--text-primary);"
				/>
			</div>

			<div>
				<label for="login-password" class="block text-sm font-medium" style="color: var(--text-primary);">
					Password
				</label>
				<input
					id="login-password"
					name="password"
					type="password"
					autocomplete="current-password"
					required
					placeholder="Enter your password"
					class="bv-input mt-1.5 w-full rounded-md border px-3 py-2 text-sm"
					style="background-color: var(--bg-canvas); border-color: var(--border-subtle); color: var(--text-primary);"
				/>
			</div>

			<button
				type="submit"
				disabled={submitting}
				class="bv-btn w-full rounded-md px-4 py-2.5 text-sm font-semibold text-[#FFFDF8] cursor-pointer disabled:opacity-70"
				style="background-color: var(--accent-action);"
			>
				{submitting ? 'Logging in...' : 'Log In'}
			</button>

			<div class="text-right">
				<button
					type="button"
					onclick={() => (mode = 'recover')}
					class="text-xs font-medium underline cursor-pointer"
					style="color: var(--text-muted);"
				>
					Forgot password?
				</button>
			</div>
		</form>

		<div class="my-5 border-t" style="border-color: var(--border-subtle);"></div>

		<button
			type="button"
			onclick={() => (mode = 'join')}
			class="bv-btn w-full flex items-center justify-center gap-2 rounded-md border px-4 py-2.5 text-sm font-medium cursor-pointer"
			style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
		>
			<span>Have a room code? Join a classroom</span>
			<ArrowRight class="h-4 w-4" aria-hidden="true" />
		</button>
	{:else if mode === 'recover'}
		<form
			method="POST"
			action="?/recoverPassword"
			class="mt-5 space-y-3.5"
			use:enhance={() => {
				submitting = true;
				return async ({ update }) => {
					submitting = false;
					await update();
				};
			}}
		>
			<div>
				<label for="rec-username" class="block text-sm font-medium" style="color: var(--text-primary);">
					Username
				</label>
				<input
					id="rec-username"
					name="username"
					type="text"
					required
					value={form?.username ?? ''}
					class="bv-input mt-1 w-full rounded-md border px-3 py-2 text-sm"
					style="background-color: var(--bg-canvas); border-color: var(--border-subtle); color: var(--text-primary);"
				/>
			</div>
			<div>
				<label for="rec-key" class="block text-sm font-medium" style="color: var(--text-primary);">
					Recovery Key (or Guardian Password)
				</label>
				<input
					id="rec-key"
					name="recoveryKey"
					type="text"
					required
					placeholder="BV-XXXX-XXXX-XXXX"
					class="bv-input mt-1 w-full rounded-md border px-3 py-2 font-mono text-sm"
					style="background-color: var(--bg-canvas); border-color: var(--border-subtle); color: var(--text-primary);"
				/>
			</div>
			<div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
				<div>
					<label for="rec-pw" class="block text-xs font-medium" style="color: var(--text-primary);">
						New Password
					</label>
					<input
						id="rec-pw"
						name="newPassword"
						type="password"
						required
						minlength="8"
						class="bv-input mt-1 w-full rounded-md border px-3 py-1.5 text-sm"
						style="background-color: var(--bg-canvas); border-color: var(--border-subtle); color: var(--text-primary);"
					/>
				</div>
				<div>
					<label for="rec-pw-confirm" class="block text-xs font-medium" style="color: var(--text-primary);">
						Confirm Password
					</label>
					<input
						id="rec-pw-confirm"
						name="confirmPassword"
						type="password"
						required
						minlength="8"
						class="bv-input mt-1 w-full rounded-md border px-3 py-1.5 text-sm"
						style="background-color: var(--bg-canvas); border-color: var(--border-subtle); color: var(--text-primary);"
					/>
				</div>
			</div>
			<button
				type="submit"
				disabled={submitting}
				class="bv-btn w-full rounded-md px-4 py-2.5 text-sm font-semibold text-[#FFFDF8] cursor-pointer disabled:opacity-70"
				style="background-color: var(--accent-action);"
			>
				{submitting ? 'Resetting...' : 'Reset Password'}
			</button>
		</form>

		<div class="my-4 border-t" style="border-color: var(--border-subtle);"></div>

		<button
			type="button"
			onclick={() => (mode = 'login')}
			class="bv-btn w-full flex items-center justify-center gap-2 rounded-md border px-4 py-2.5 text-sm font-medium cursor-pointer"
			style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
		>
			<span>Back to Log In</span>
			<ArrowRight class="h-4 w-4" aria-hidden="true" />
		</button>
	{:else}
		<form
			method="POST"
			action="?/joinCode"
			class="mt-5 space-y-4"
			use:enhance={() => {
				submitting = true;
				return async ({ update }) => {
					submitting = false;
					await update();
				};
			}}
		>
			<div>
				<label for="join-code" class="block text-sm font-medium" style="color: var(--text-primary);">
					Room Code
				</label>
				<input
					id="join-code"
					name="code"
					type="text"
					required
					maxlength="10"
					autocomplete="off"
					spellcheck="false"
					value={codeValue}
					oninput={handleCodeInput}
					placeholder="CASTLE"
					class="bv-input mt-1.5 w-full rounded-md border px-3 py-2 font-mono text-base font-semibold tracking-widest uppercase"
					style="background-color: var(--bg-canvas); border-color: var(--border-subtle); color: var(--text-primary);"
				/>
			</div>

			<div>
				<label for="join-display-name" class="block text-sm font-medium" style="color: var(--text-primary);">
					Display Name <span class="font-normal" style="color: var(--text-muted);">(optional)</span>
				</label>
				<input
					id="join-display-name"
					name="displayName"
					type="text"
					maxlength="32"
					value={form?.displayName ?? ''}
					placeholder="Optional (skip for a random chess name)"
					class="bv-input mt-1.5 w-full rounded-md border px-3 py-2 text-sm"
					style="background-color: var(--bg-canvas); border-color: var(--border-subtle); color: var(--text-primary);"
				/>
			</div>

			<button
				type="submit"
				disabled={submitting}
				class="bv-btn w-full rounded-md px-4 py-2.5 text-sm font-semibold text-[#FFFDF8] cursor-pointer disabled:opacity-70"
				style="background-color: var(--accent-action);"
			>
				{submitting ? 'Joining...' : 'Join Classroom'}
			</button>
		</form>

		<div class="my-5 border-t" style="border-color: var(--border-subtle);"></div>

		<button
			type="button"
			onclick={() => (mode = 'login')}
			class="bv-btn w-full flex items-center justify-center gap-2 rounded-md border px-4 py-2.5 text-sm font-medium cursor-pointer"
			style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
		>
			<span>Have an account? Log in</span>
			<ArrowRight class="h-4 w-4" aria-hidden="true" />
		</button>
	{/if}
</section>

<style>
	.bv-input:focus-visible {
		outline: 2px solid var(--accent-action);
		outline-offset: 1px;
	}
</style>
