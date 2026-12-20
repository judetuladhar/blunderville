<script lang="ts">
	let { class: className = '' }: { class?: string } = $props();

	const SMILEYS: Array<{ deg: number; size: string; offset: string }> = [
		{ deg: -22, size: 'text-2xl', offset: 'translate-y-1' },
		{ deg: 14, size: 'text-4xl', offset: '-translate-y-2' },
		{ deg: -10, size: 'text-xl', offset: 'translate-y-2' },
		{ deg: 24, size: 'text-3xl', offset: '-translate-y-1' },
		{ deg: -18, size: 'text-2xl', offset: 'translate-y-1' }
	];
</script>

<div
	aria-hidden="true"
	class={`flex flex-wrap items-center justify-center gap-3 select-none ${className}`}
>
	{#each SMILEYS as item, idx (idx)}
		<span
			class={`inline-flex items-center justify-center rounded-lg px-3 py-1.5 font-mono font-extrabold text-[#FFFDF8] shadow-sm ${item.size} ${item.offset}`}
			style={`background-color: var(--accent-brand); transform: rotate(${item.deg}deg);`}
		>
			:)
		</span>
	{/each}
</div>
