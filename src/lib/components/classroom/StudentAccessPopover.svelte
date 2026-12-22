<script lang="ts">
	import { ChevronDown, ShieldCheck } from '@lucide/svelte';
	import type { ClassroomSettings, StudentMoveVisibility } from '$lib/types/db';

	let {
		roomSettings,
		onUpdateSettings
	}: {
		roomSettings: ClassroomSettings;
		onUpdateSettings: (patch: Partial<ClassroomSettings>) => void;
	} = $props();

	let open = $state(false);
	let containerEl: HTMLDivElement | undefined = $state();

	const TOGGLES: Array<[keyof ClassroomSettings, string]> = [
		['allowStudentMoves', 'Movement'],
		['allowStudentFreeEdit', 'Free Movement'],
		['allowStudentNotations', 'Annotation'],
		['allowEngineEval', 'Engine'],
		['allowOpeningsDb', 'Database']
	];

	let enabledCount = $derived(
		TOGGLES.reduce((sum, [key]) => sum + (roomSettings[key] ? 1 : 0), 0)
	);

	function handleWindowClick(event: MouseEvent): void {
		if (!open || !containerEl) return;
		if (!containerEl.contains(event.target as Node)) {
			open = false;
		}
	}

	function handleWindowKeydown(event: KeyboardEvent): void {
		if (open && event.key === 'Escape') {
			open = false;
		}
	}
</script>

<svelte:window onclick={handleWindowClick} onkeydown={handleWindowKeydown} />

<div bind:this={containerEl} class="relative">
	<button
		type="button"
		onclick={() => (open = !open)}
		aria-expanded={open}
		aria-haspopup="true"
		class="bv-btn inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-medium whitespace-nowrap cursor-pointer"
		style={open
			? 'background-color: var(--accent-brand); border-color: var(--accent-brand); color: #FFFDF8;'
			: 'background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);'}
	>
		<ShieldCheck class="h-3.5 w-3.5" aria-hidden="true" />
		<span>Student Access ({enabledCount}/5)</span>
		<ChevronDown class="h-3.5 w-3.5 transition-transform {open ? 'rotate-180' : ''}" aria-hidden="true" />
	</button>

	{#if open}
		<div
			role="dialog"
			aria-label="Student access permissions"
			class="bv-popover-in absolute bottom-full right-0 z-40 mb-2 w-64 rounded-lg border p-3 shadow-xl"
			style="background-color: var(--bg-card); border-color: var(--border-subtle);"
		>
			<div class="mb-2 flex items-center justify-between">
				<span class="text-[11px] font-bold uppercase tracking-wide" style="color: var(--text-muted);">
					Student Access
				</span>
				<span class="text-[11px]" style="color: var(--text-muted);">{enabledCount}/5 active</span>
			</div>

			<div class="space-y-1.5">
				{#each TOGGLES as [key, label] (key)}
					{@const enabled = roomSettings[key] as boolean}
					<button
						type="button"
						onclick={() => onUpdateSettings({ [key]: !enabled })}
						class="flex w-full items-center justify-between rounded-md border px-2.5 py-1.5 text-xs font-medium cursor-pointer"
						style={enabled
							? 'background-color: var(--bg-elevated); border-color: var(--accent-action); color: var(--text-primary);'
							: 'background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-muted);'}
					>
						<span>{label}</span>
						<span class="inline-flex items-center gap-1.5 text-[11px] font-semibold">
							<span
								class="h-2 w-2 rounded-full"
								style={enabled
									? 'background-color: var(--accent-action);'
									: 'background-color: var(--text-muted);'}
							></span>
							<span>{enabled ? 'On' : 'Off'}</span>
						</span>
					</button>
				{/each}
			</div>

			<label class="mt-2.5 flex items-center justify-between gap-2 border-t pt-2.5 text-xs" style="border-color: var(--border-subtle); color: var(--text-muted);">
				<span class="font-medium">Notation</span>
				<select
					value={roomSettings.studentMoveVisibility}
					onchange={(e) =>
						onUpdateSettings({
							studentMoveVisibility: e.currentTarget.value as StudentMoveVisibility
						})}
					class="rounded-md border px-2 py-1 text-xs"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
				>
					<option value="played_only">Played Only</option>
					<option value="full">Full</option>
					<option value="hidden">Hidden</option>
				</select>
			</label>
		</div>
	{/if}
</div>
