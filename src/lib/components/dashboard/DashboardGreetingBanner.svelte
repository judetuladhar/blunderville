<script lang="ts">
	import { BookOpen, Microscope, PlusSquare, Users } from '@lucide/svelte';
	import BrandSmiley from '$lib/components/brand/BrandSmiley.svelte';

	let {
		displayName,
		activeRole,
		classroomCount,
		homeworkCount,
		connectionCount,
		timeZone = null,
		onJoinClassroomClick
	}: {
		displayName: string;
		activeRole: 'coach' | 'student';
		classroomCount: number;
		homeworkCount: number;
		connectionCount: number;
		timeZone?: string | null;
		onJoinClassroomClick?: () => void;
	} = $props();

	let resolvedTz = $derived.by(() => {
		if (timeZone) return timeZone;
		if (typeof Intl !== 'undefined') {
			return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
		}
		return undefined;
	});

	let greetingLabel = $derived.by(() => {
		let hour = new Date().getHours();
		if (resolvedTz) {
			try {
				const parts = new Intl.DateTimeFormat('en-US', {
					timeZone: resolvedTz,
					hour: 'numeric',
					hour12: false
				}).formatToParts(new Date());
				const h = Number(parts.find((p) => p.type === 'hour')?.value);
				if (Number.isFinite(h)) hour = h === 24 ? 0 : h;
			} catch {
				// Fallback to local hour
			}
		}
		if (hour < 12) return 'Good morning';
		if (hour < 17) return 'Good afternoon';
		return 'Good evening';
	});

	let dateLabel = $derived.by(() => {
		try {
			return new Date().toLocaleDateString('en-US', {
				timeZone: resolvedTz,
				weekday: 'short',
				month: 'short',
				day: 'numeric'
			});
		} catch {
			return new Date().toLocaleDateString('en-US', {
				weekday: 'short',
				month: 'short',
				day: 'numeric'
			});
		}
	});
</script>

<section
	data-tour="dash-greeting"
	class="flex flex-wrap items-center justify-between gap-4 rounded-lg border p-5 shadow-sm"
	style="background-color: var(--bg-card); border-color: var(--border-subtle);"
>
	<div class="flex min-w-0 items-center gap-4">
		<BrandSmiley class="h-9 w-12 shrink-0" />

		<div class="min-w-0 space-y-1">
			<p class="text-xs font-medium" style="color: var(--text-muted);">{dateLabel}</p>
			<h2 class="truncate text-xl font-bold tracking-tight" style="color: var(--text-primary);">
				{greetingLabel}, {displayName}
			</h2>
			<p class="text-xs" style="color: var(--text-muted);">
				{classroomCount} {classroomCount === 1 ? 'classroom' : 'classrooms'} · {homeworkCount} active homework · {connectionCount} {activeRole === 'coach' ? 'students' : 'friends'}
			</p>
		</div>
	</div>

	<div class="flex flex-wrap items-center gap-2 text-xs font-semibold">
		{#if activeRole === 'coach'}
			<a
				href="/host"
				class="bv-btn inline-flex items-center gap-1.5 rounded-md bg-[#185A3F] px-3.5 py-2 text-[#FFFDF8] hover:bg-[#1F6E4E]"
			>
				<PlusSquare class="h-3.5 w-3.5" aria-hidden="true" />
				<span>Host a new room</span>
			</a>
			<a
				href="/prep"
				class="bv-btn inline-flex items-center gap-1.5 rounded-md border px-3 py-2"
				style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
			>
				<BookOpen class="h-3.5 w-3.5" aria-hidden="true" />
				<span>Prepare classroom</span>
			</a>
			<a
				href="/roster"
				class="bv-btn inline-flex items-center gap-1.5 rounded-md border px-3 py-2"
				style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
			>
				<Users class="h-3.5 w-3.5" aria-hidden="true" />
				<span>Manage students</span>
			</a>
		{:else}
			<button
				type="button"
				onclick={() => onJoinClassroomClick?.()}
				class="bv-btn inline-flex items-center gap-1.5 rounded-md bg-[#185A3F] px-3.5 py-2 text-[#FFFDF8] hover:bg-[#1F6E4E] cursor-pointer"
			>
				<PlusSquare class="h-3.5 w-3.5" aria-hidden="true" />
				<span>Join classroom</span>
			</button>
			<a
				href="/homework"
				class="bv-btn inline-flex items-center gap-1.5 rounded-md border px-3 py-2"
				style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
			>
				<BookOpen class="h-3.5 w-3.5" aria-hidden="true" />
				<span>Homework</span>
			</a>
			<a
				href="/analysis"
				class="bv-btn inline-flex items-center gap-1.5 rounded-md border px-3 py-2"
				style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-primary);"
			>
				<Microscope class="h-3.5 w-3.5" aria-hidden="true" />
				<span>Analysis board</span>
			</a>
		{/if}
	</div>
</section>
