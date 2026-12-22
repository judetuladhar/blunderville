<script lang="ts">
	import BrandSmiley from '$lib/components/brand/BrandSmiley.svelte';
	import ThemeToggle from '$lib/components/ui/ThemeToggle.svelte';

	function focusLogin(): void {
		const el = document.getElementById('login-username');
		if (!el) return;
		el.scrollIntoView({ behavior: 'smooth', block: 'center' });
		el.focus({ preventScroll: true });
	}
</script>

<header class="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 py-4">
	<a href="/" class="flex items-center gap-2.5">
		<BrandSmiley class="!h-7 !w-9 shrink-0" />
		<div class="flex flex-col">
			<span
				class="text-xl font-bold leading-none tracking-tight"
				style="font-family: 'Fredoka', ui-rounded, 'SF Pro Rounded', system-ui, sans-serif; color: var(--accent-brand);"
			>
				blunderville
			</span>
			<span class="mt-0.5 text-[11px]" style="color: var(--text-muted);">
				Live chess classrooms for coaches &amp; students
			</span>
		</div>
	</a>

	<div class="flex flex-wrap items-center gap-2 sm:gap-3">
		<nav aria-label="Landing sections" class="hidden items-center gap-4 text-xs font-medium md:flex">
			<a href="/demo" class="transition-colors hover:underline" style="color: var(--text-muted);">
				Demo
			</a>
			<a href="#for-coaches" class="transition-colors hover:underline" style="color: var(--text-muted);">
				For coaches
			</a>
			<a href="#under-the-hood" class="transition-colors hover:underline" style="color: var(--text-muted);">
				Engineering
			</a>
			<a href="#contact" class="transition-colors hover:underline" style="color: var(--text-muted);">
				Contact
			</a>
		</nav>

		<ThemeToggle />

		<button
			type="button"
			onclick={focusLogin}
			class="bv-btn rounded-md border px-3 py-1.5 text-xs font-semibold cursor-pointer"
			style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
		>
			Log in
		</button>
	</div>
</header>
