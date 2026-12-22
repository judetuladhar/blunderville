<script lang="ts">
	let { class: className = '' }: { class?: string } = $props();
</script>

<svg
	viewBox="0 0 64 46"
	aria-hidden="true"
	class="h-10 w-14 select-none {className}"
>
	<circle cx="21" cy="13" r="4.5" fill="var(--accent-brand)" />
	<circle cx="43" cy="13" r="4.5" fill="var(--accent-brand)" />
	<path
		d="M 14 27 Q 32 42 50 27"
		fill="none"
		stroke="var(--accent-brand)"
		stroke-width="7.5"
		stroke-linecap="round"
	/>
</svg>
