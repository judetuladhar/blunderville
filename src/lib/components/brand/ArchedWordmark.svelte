<script lang="ts">
	let { class: className = '' }: { class?: string } = $props();
</script>

<svg
	viewBox="0 0 440 104"
	class="w-full max-w-[380px] select-none overflow-visible {className}"
	role="img"
	aria-label="blunderville"
>
	<defs>
		<path id="bv-wordmark-arc" d="M 22 88 Q 220 34 418 88" fill="none" />
	</defs>
	<text
		class="wordmark-text"
		fill="var(--accent-brand)"
		font-size="56"
		font-weight="700"
		letter-spacing="-0.02em"
	>
		<textPath href="#bv-wordmark-arc" startOffset="50%" text-anchor="middle">
			blunderville
		</textPath>
	</text>
</svg>

<style>
	.wordmark-text {
		font-family: 'Fredoka', ui-rounded, 'SF Pro Rounded', system-ui, sans-serif;
	}
</style>
