<script lang="ts">
	import BrandSmiley from '$lib/components/brand/BrandSmiley.svelte';
	import ThemeToggle from '$lib/components/ui/ThemeToggle.svelte';
</script>

<header class="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 py-4">
	<a href="/" class="flex items-center gap-3">
		<BrandSmiley class="!h-9 !w-12 shrink-0" />
		<span
			class="text-2xl font-bold leading-none tracking-tight sm:text-3xl"
			style="font-family: 'Fredoka', ui-rounded, 'SF Pro Rounded', system-ui, sans-serif; color: var(--accent-brand);"
		>
			blunderville
		</span>
	</a>

	<ThemeToggle />
</header>
