<script lang="ts">
	import { themeStore } from '$lib/stores/theme.svelte';

	let faceColor = $derived(themeStore.isDark ? '#FFFDF8' : '#1E1B18');
</script>

<div
	aria-hidden="true"
	class="hidden lg:flex flex-col items-center justify-center py-6 select-none pointer-events-none"
>
	<svg
		viewBox="0 0 240 520"
		class="h-[520px] w-full max-w-[240px]"
		style="filter: drop-shadow(0 18px 26px rgba(0, 0, 0, 0.08));"
	>
		<defs>
			<linearGradient id="bv-monument-body" x1="0" y1="0" x2="1" y2="0.2">
				<stop offset="0%" stop-color="color-mix(in srgb, var(--bg-canvas) 91%, var(--text-primary) 9%)" />
				<stop offset="55%" stop-color="color-mix(in srgb, var(--bg-canvas) 84%, var(--text-primary) 16%)" />
				<stop offset="100%" stop-color="color-mix(in srgb, var(--bg-canvas) 76%, var(--text-primary) 24%)" />
			</linearGradient>
			<linearGradient id="bv-monument-base" x1="0" y1="0" x2="1" y2="0">
				<stop offset="0%" stop-color="color-mix(in srgb, var(--bg-canvas) 85%, var(--text-primary) 15%)" />
				<stop offset="100%" stop-color="color-mix(in srgb, var(--bg-canvas) 72%, var(--text-primary) 28%)" />
			</linearGradient>
		</defs>

		<!-- Ground shadow -->
		<ellipse
			cx="120"
			cy="494"
			rx="78"
			ry="12"
			fill="color-mix(in srgb, var(--bg-canvas) 82%, var(--text-primary) 18%)"
			opacity="0.45"
		/>

		<!-- Finial orb -->
		<circle
			cx="120"
			cy="42"
			r="16"
			fill="url(#bv-monument-body)"
			stroke="color-mix(in srgb, var(--bg-canvas) 65%, var(--text-primary) 35%)"
			stroke-width="2"
		/>

		<!-- Mitre head -->
		<path
			d="M120 62 C76 92, 62 152, 78 205 C88 228, 152 228, 162 205 C178 152, 164 92, 120 62 Z"
			fill="url(#bv-monument-body)"
			stroke="color-mix(in srgb, var(--bg-canvas) 65%, var(--text-primary) 35%)"
			stroke-width="2"
		/>

		<!-- Subtle 3D specular highlight on left curve -->
		<path
			d="M104 86 C86 112, 80 148, 86 184"
			fill="none"
			stroke="color-mix(in srgb, var(--bg-canvas) 95%, #ffffff 25%)"
			stroke-width="4"
			stroke-linecap="round"
			opacity="0.55"
		/>

		<!-- Collar ring -->
		<rect
			x="74"
			y="218"
			width="92"
			height="18"
			rx="8"
			fill="url(#bv-monument-base)"
			stroke="color-mix(in srgb, var(--bg-canvas) 65%, var(--text-primary) 35%)"
			stroke-width="2"
		/>

		<!-- Tall minimalist-3D shaft -->
		<path
			d="M84 236 C78 308, 66 376, 56 436 L184 436 C174 376, 162 308, 156 236 Z"
			fill="url(#bv-monument-body)"
			stroke="color-mix(in srgb, var(--bg-canvas) 65%, var(--text-primary) 35%)"
			stroke-width="2"
		/>

		<!-- Pedestal tiers -->
		<rect
			x="46"
			y="436"
			width="148"
			height="24"
			rx="8"
			fill="url(#bv-monument-base)"
			stroke="color-mix(in srgb, var(--bg-canvas) 65%, var(--text-primary) 35%)"
			stroke-width="2"
		/>
		<rect
			x="34"
			y="460"
			width="172"
			height="26"
			rx="10"
			fill="url(#bv-monument-base)"
			stroke="color-mix(in srgb, var(--bg-canvas) 65%, var(--text-primary) 35%)"
			stroke-width="2"
		/>

		<!-- Derpy :) face (tilted playfully) -->
		<g transform="translate(120, 150) rotate(-8)">
			<circle cx="-18" cy="-8" r="4.5" fill={faceColor} />
			<circle cx="16" cy="-12" r="5" fill={faceColor} />
			<path
				d="M-16 8 Q2 24 22 4"
				fill="none"
				stroke={faceColor}
				stroke-width="4.5"
				stroke-linecap="round"
			/>
		</g>
	</svg>
</div>
