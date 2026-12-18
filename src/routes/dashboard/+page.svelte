<script lang="ts">
	import { LogOut, Moon, Sun } from '@lucide/svelte';
	import { themeStore } from '$lib/stores/theme.svelte';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

<div class="min-h-screen p-6">
	<header class="mx-auto flex max-w-5xl items-center justify-between gap-4">
		<div>
			<h1 class="text-2xl font-bold" style="color: var(--text-primary);">
				Hi, {data.user.displayName}
			</h1>
			<div class="mt-2 flex flex-wrap gap-2">
				{#if data.user.roles.isAdmin}
					<span
						class="rounded-md border px-2 py-0.5 text-xs font-medium"
						style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--accent-brand);"
					>
						Admin
					</span>
				{/if}
				{#if data.user.roles.isCoach}
					<span
						class="rounded-md border px-2 py-0.5 text-xs font-medium"
						style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--accent-action);"
					>
						Coach
					</span>
				{/if}
				{#if data.user.roles.isStudent}
					<span
						class="rounded-md border px-2 py-0.5 text-xs font-medium"
						style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-muted);"
					>
						Student
					</span>
				{/if}
			</div>
		</div>

		<div class="flex items-center gap-2">
			<button
				type="button"
				onclick={() => themeStore.toggle()}
				aria-label="Toggle color theme"
				class="bv-btn inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium cursor-pointer"
				style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
			>
				{#if themeStore.isDark}
					<Sun class="h-4 w-4" aria-hidden="true" />
				{:else}
					<Moon class="h-4 w-4" aria-hidden="true" />
				{/if}
			</button>

			<form method="POST" action="/logout">
				<button
					type="submit"
					class="bv-btn inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium cursor-pointer"
					style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
				>
					<LogOut class="h-4 w-4" aria-hidden="true" />
					<span>Log Out</span>
				</button>
			</form>
		</div>
	</header>

	<main class="mx-auto mt-8 max-w-5xl">
		<section
			class="rounded-lg border p-6"
			style="background-color: var(--bg-card); border-color: var(--border-subtle);"
		>
			<p class="text-sm" style="color: var(--text-muted);">
				Dashboard shell ready for Milestone 1.5 (3x2 Bento Grid). You can test joining the seeded classroom:
			</p>
			<a
				href="/rooms/CASTLE"
				class="bv-btn mt-4 inline-flex items-center rounded-md px-4 py-2 text-sm font-semibold text-[#FFFDF8]"
				style="background-color: var(--accent-action);"
			>
				Open Room CASTLE
			</a>
		</section>
	</main>
</div>
