<script lang="ts">
	import { Check, Copy, QrCode, X } from '@lucide/svelte';
	import { generateQrSvg } from '$lib/utils/qrSvg';

	let {
		open,
		connectCode,
		origin,
		onClose
	}: {
		open: boolean;
		connectCode: string;
		origin: string;
		onClose: () => void;
	} = $props();

	let copiedCode = $state(false);
	let copiedLink = $state(false);

	let shareUrl = $derived(`${origin}/friends?connect=${encodeURIComponent(connectCode)}`);
	let qr = $derived(open && connectCode ? generateQrSvg(shareUrl, `QR code for ${connectCode}`) : null);

	async function copyText(text: string, which: 'code' | 'link'): Promise<void> {
		try {
			await navigator.clipboard.writeText(text);
			if (which === 'code') {
				copiedCode = true;
				setTimeout(() => (copiedCode = false), 1500);
			} else {
				copiedLink = true;
				setTimeout(() => (copiedLink = false), 1500);
			}
		} catch {
			// Clipboard unavailable
		}
	}

	function handleKeydown(event: KeyboardEvent): void {
		if (open && event.key === 'Escape') {
			onClose();
		}
	}
</script>

<svelte:window onkeydown={handleKeydown} />

{#if open}
	<div
		role="dialog"
		aria-modal="true"
		aria-labelledby="qr-modal-title"
		class="bv-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
		onclick={(e) => {
			if (e.target === e.currentTarget) onClose();
		}}
		onkeydown={(e) => {
			if (e.key === 'Escape') onClose();
		}}
		tabindex="-1"
	>
		<div
			class="bv-modal-in w-full max-w-sm space-y-4 rounded-lg border p-5 shadow-lg"
			style="background-color: var(--bg-card); border-color: var(--border-subtle);"
		>
			<div class="flex items-center justify-between gap-2 border-b pb-3" style="border-color: var(--border-subtle);">
				<div class="flex items-center gap-2">
					<QrCode class="h-4 w-4" style="color: var(--accent-brand);" aria-hidden="true" />
					<h2 id="qr-modal-title" class="text-base font-bold" style="color: var(--text-primary);">
						Share Connect Code
					</h2>
				</div>
				<button
					type="button"
					onclick={onClose}
					aria-label="Close modal"
					class="rounded-md p-1 cursor-pointer"
					style="color: var(--text-muted);"
				>
					<X class="h-4 w-4" aria-hidden="true" />
				</button>
			</div>

			{#if qr}
				<div class="mx-auto w-56 overflow-hidden rounded-md border p-2 shadow-sm" style="background-color: #ffffff; border-color: var(--border-subtle);">
					{@html qr.svg}
				</div>
			{/if}

			<div class="space-y-2 text-xs">
				<div class="flex items-center justify-between gap-2 rounded-md border px-3 py-2" style="background-color: var(--bg-elevated); border-color: var(--border-subtle);">
					<span class="font-mono text-sm font-bold tracking-wider" style="color: var(--accent-brand);">
						{connectCode}
					</span>
					<button
						type="button"
						onclick={() => copyText(connectCode, 'code')}
						class="bv-btn inline-flex items-center gap-1 rounded-md border px-2.5 py-1 font-semibold cursor-pointer"
						style="background-color: var(--bg-card); border-color: var(--border-subtle); color: var(--text-primary);"
					>
						{#if copiedCode}
							<Check class="h-3 w-3" aria-hidden="true" /><span>Copied</span>
						{:else}
							<Copy class="h-3 w-3" aria-hidden="true" /><span>Copy Code</span>
						{/if}
					</button>
				</div>

				<button
					type="button"
					onclick={() => copyText(shareUrl, 'link')}
					class="bv-btn flex w-full items-center justify-center gap-1.5 rounded-md border px-3 py-2 font-semibold cursor-pointer"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
				>
					{#if copiedLink}
						<Check class="h-3.5 w-3.5" style="color: var(--accent-action);" aria-hidden="true" />
						<span>Invite Link Copied</span>
					{:else}
						<Copy class="h-3.5 w-3.5" aria-hidden="true" />
						<span>Copy Direct Invite Link</span>
					{/if}
				</button>
			</div>
		</div>
	</div>
{/if}
