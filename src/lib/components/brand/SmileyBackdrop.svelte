<script lang="ts">
	import { generateSmileyGrid } from '$lib/utils/smileyGrid';

	const SMILEYS = generateSmileyGrid(6, 8);
</script>

<div
	aria-hidden="true"
	class="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
>
	{#each SMILEYS as point (point.id)}
		<span
			class="absolute font-mono font-bold leading-none text-[#4c1d95]/45 dark:text-[#c4b5fd]/40"
			style={`left: ${point.leftPct}%; top: ${point.topPct}%; font-size: ${point.sizeRem}rem; transform: translate(-50%, -50%) rotate(${point.rotateDeg}deg);`}
		>
			:)
		</span>
	{/each}
</div>
