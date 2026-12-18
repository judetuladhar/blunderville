<script lang="ts">
	let { class: className = '' }: { class?: string } = $props();
</script>

<!-- Isolated mascot slot: replace with custom artwork anytime -->
<svg
	viewBox="0 0 180 220"
	class="w-40 h-48 select-none {className}"
	fill="none"
	role="img"
	aria-label="Smiling chess bishop mascot"
>
	<!-- Finial -->
	<circle
		cx="90"
		cy="24"
		r="10"
		fill="var(--bg-card)"
		stroke="var(--text-primary)"
		stroke-width="4"
	/>
	<!-- Miter body -->
	<path
		d="M90 36 C60 54, 48 86, 56 122 L124 122 C132 86, 120 54, 90 36 Z"
		fill="var(--bg-card)"
		stroke="var(--text-primary)"
		stroke-width="4"
		stroke-linejoin="round"
	/>
	<!-- Traditional bishop diagonal slit -->
	<path
		d="M104 54 L88 70"
		stroke="var(--text-primary)"
		stroke-width="4"
		stroke-linecap="round"
	/>
	<!-- Smiley eyes -->
	<circle cx="77" cy="87" r="3.5" fill="var(--text-primary)" />
	<circle cx="103" cy="87" r="3.5" fill="var(--text-primary)" />
	<!-- Friendly smile -->
	<path
		d="M78 100 Q90 112 102 100"
		stroke="var(--text-primary)"
		stroke-width="3.5"
		stroke-linecap="round"
		fill="none"
	/>
	<!-- Collar -->
	<rect
		x="52"
		y="122"
		width="76"
		height="12"
		rx="6"
		fill="var(--bg-elevated)"
		stroke="var(--text-primary)"
		stroke-width="4"
	/>
	<!-- Stem -->
	<path
		d="M64 134 C64 152, 56 164, 48 176 L132 176 C124 164, 116 152, 116 134 Z"
		fill="var(--bg-card)"
		stroke="var(--text-primary)"
		stroke-width="4"
		stroke-linejoin="round"
	/>
	<!-- Base plinth -->
	<rect
		x="38"
		y="176"
		width="104"
		height="14"
		rx="5"
		fill="var(--bg-elevated)"
		stroke="var(--text-primary)"
		stroke-width="4"
	/>
	<rect
		x="30"
		y="190"
		width="120"
		height="14"
		rx="5"
		fill="var(--bg-card)"
		stroke="var(--text-primary)"
		stroke-width="4"
	/>
</svg>
