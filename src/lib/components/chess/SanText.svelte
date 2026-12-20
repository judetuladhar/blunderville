<script lang="ts">
	import { splitFigurineTokens } from '$lib/chess/notation';

	let { text }: { text: string } = $props();

	let tokens = $derived(splitFigurineTokens(text));
</script>

{#each tokens as tok, i (i)}
	{#if tok.isFigurine}
		<span class="inline-block text-[1.28em] leading-none align-[-0.08em]">{tok.text}</span>
	{:else}
		{tok.text}
	{/if}
{/each}
