<script lang="ts">
	import { enhance } from '$app/forms';
	import { Check, Copy, KeyRound, UserCheck } from '@lucide/svelte';
	import type { User } from '$lib/types/db';

	let {
		user,
		guardianPassword = '',
		profileMessage = null,
		profileError = null,
		passwordMessage = null,
		passwordError = null
	}: {
		user: User;
		guardianPassword?: string;
		profileMessage?: string | null;
		profileError?: string | null;
		passwordMessage?: string | null;
		passwordError?: string | null;
	} = $props();

	let copiedCode = $state(false);

	async function copyConnectCode(): Promise<void> {
		if (!user.connectCode) return;
		try {
			await navigator.clipboard.writeText(user.connectCode);
			copiedCode = true;
			setTimeout(() => (copiedCode = false), 1500);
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
				<UserCheck class="h-4 w-4" style="color: var(--accent-brand);" aria-hidden="true" />
				<h2 class="text-base font-bold" style="color: var(--text-primary);">Profile &amp; Handles</h2>
			</div>

			{#if user.connectCode}
				<button
					type="button"
					onclick={copyConnectCode}
					class="bv-btn inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-xs font-semibold cursor-pointer"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--accent-brand);"
				>
					<span>{user.connectCode}</span>
					{#if copiedCode}
						<Check class="h-3 w-3" aria-hidden="true" />
					{:else}
						<Copy class="h-3 w-3" aria-hidden="true" />
					{/if}
				</button>
			{/if}
		</div>

		<form
			method="POST"
			action="?/updateProfile"
			use:enhance={() => async ({ update }) => {
				await update({ reset: false });
			}}
			class="space-y-3 text-xs"
		>
			<input type="hidden" name="guardianPassword" value={guardianPassword} />
			<div class="space-y-1">
				<label for="prof-display-name" class="block font-semibold" style="color: var(--text-primary);">
					Display Name
				</label>
				<input
					id="prof-display-name"
					name="displayName"
					type="text"
					required
					minlength="2"
					maxlength="60"
					value={user.displayName}
					class="w-full rounded-md border px-3 py-2 text-sm"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
				/>
			</div>

			<div class="space-y-1">
				<label for="prof-bio" class="block font-semibold" style="color: var(--text-primary);">
					Bio
				</label>
				<textarea
					id="prof-bio"
					name="bio"
					rows="2"
					maxlength="500"
					value={user.bio ?? ''}
					placeholder="Opening preferences, goals, or coaching focus..."
					class="w-full resize-none rounded-md border px-3 py-2 text-sm"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
				></textarea>
			</div>

			<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
				<div class="space-y-1">
					<label for="prof-lichess" class="block font-semibold" style="color: var(--text-primary);">
						Lichess Username
					</label>
					<input
						id="prof-lichess"
						name="lichessUsername"
						type="text"
						value={user.lichessUsername ?? ''}
						placeholder="e.g. DrNykterstein"
						class="w-full rounded-md border px-3 py-1.5 text-sm"
						style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
					/>
				</div>
				<div class="space-y-1">
					<label for="prof-chesscom" class="block font-semibold" style="color: var(--text-primary);">
						Chess.com Username
					</label>
					<input
						id="prof-chesscom"
						name="chesscomUsername"
						type="text"
						value={user.chesscomUsername ?? ''}
						placeholder="e.g. Hikaru"
						class="w-full rounded-md border px-3 py-1.5 text-sm"
						style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
					/>
				</div>
			</div>

			<div class="space-y-2 rounded-md border p-3" style="background-color: var(--bg-elevated); border-color: var(--border-subtle);">
				<div class="space-y-1">
					<label for="prof-chesstempo" class="block font-semibold" style="color: var(--text-primary);">
						ChessTempo Username
					</label>
					<input
						id="prof-chesstempo"
						name="chesstempoUsername"
						type="text"
						value={user.chesstempoUsername ?? ''}
						placeholder="Optional ChessTempo handle"
						class="w-full rounded-md border px-3 py-1.5 text-sm"
						style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
					/>
				</div>
				<div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
					{#each [
						['chesstempoRapid', 'Rapid', user.chesstempoRatings?.rapid],
						['chesstempoBlitz', 'Blitz', user.chesstempoRatings?.blitz],
						['chesstempoBullet', 'Bullet', user.chesstempoRatings?.bullet],
						['chesstempoPuzzle', 'Puzzle', user.chesstempoRatings?.puzzle]
					] as [name, label, val] (name)}
						<label class="space-y-1">
							<span class="block text-[11px] font-medium" style="color: var(--text-muted);">{label}</span>
							<input
								name={name as string}
								type="number"
								min="100"
								max="4000"
								value={val ?? ''}
								placeholder="--"
								class="w-full rounded-md border px-2 py-1 text-xs"
								style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
							/>
						</label>
					{/each}
				</div>
			</div>

			<div class="space-y-1">
				<label for="prof-self-elo" class="block font-semibold" style="color: var(--text-primary);">
					Optional OTB / Self-Reported Rating
				</label>
				<input
					id="prof-self-elo"
					name="selfReportedElo"
					type="number"
					min="100"
					max="3500"
					value={user.selfReportedElo ?? ''}
					placeholder="e.g. 1450"
					class="w-full rounded-md border px-3 py-1.5 text-sm"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
				/>
			</div>

			{#if profileError}
				<p role="alert" class="font-medium text-red-700">{profileError}</p>
			{:else if profileMessage}
				<p class="font-medium" style="color: var(--accent-action);">{profileMessage}</p>
			{/if}

			<button
				type="submit"
				class="bv-btn rounded-md px-4 py-2 text-xs font-bold text-[#FFFDF8] cursor-pointer"
				style="background-color: var(--accent-action);"
			>
				Save Profile
			</button>
		</form>
	</section>

	<section
		class="space-y-4 rounded-lg border p-5 shadow-sm"
		style="background-color: var(--bg-card); border-color: var(--border-subtle);"
	>
		<div class="flex items-center gap-2">
			<KeyRound class="h-4 w-4" style="color: var(--accent-brand);" aria-hidden="true" />
			<h2 class="text-base font-bold" style="color: var(--text-primary);">Change Password</h2>
		</div>

		<form method="POST" action="?/changePassword" use:enhance class="space-y-3 text-xs">
			<input type="hidden" name="guardianPassword" value={guardianPassword} />
			<div class="space-y-1">
				<label for="pw-current" class="block font-semibold" style="color: var(--text-primary);">
					Current Password
				</label>
				<input
					id="pw-current"
					name="currentPassword"
					type="password"
					required
					autocomplete="current-password"
					class="w-full rounded-md border px-3 py-2 text-sm"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
				/>
			</div>

			<div class="space-y-1">
				<label for="pw-new" class="block font-semibold" style="color: var(--text-primary);">
					New Password (8+ chars)
				</label>
				<input
					id="pw-new"
					name="newPassword"
					type="password"
					required
					minlength="8"
					autocomplete="new-password"
					class="w-full rounded-md border px-3 py-2 text-sm"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
				/>
			</div>

			<div class="space-y-1">
				<label for="pw-confirm" class="block font-semibold" style="color: var(--text-primary);">
					Confirm New Password
				</label>
				<input
					id="pw-confirm"
					name="confirmPassword"
					type="password"
					required
					minlength="8"
					autocomplete="new-password"
					class="w-full rounded-md border px-3 py-2 text-sm"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
				/>
			</div>

			{#if passwordError}
				<p role="alert" class="font-medium text-red-700">{passwordError}</p>
			{:else if passwordMessage}
				<p class="font-medium" style="color: var(--accent-action);">{passwordMessage}</p>
			{/if}

			<button
				type="submit"
				class="bv-btn rounded-md border px-4 py-2 text-xs font-bold cursor-pointer"
				style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
			>
				Update Password
			</button>
		</form>
	</section>
</div>
