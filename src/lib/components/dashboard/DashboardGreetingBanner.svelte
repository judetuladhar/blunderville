<script lang="ts">
	import { BookOpen, Microscope, PlusSquare, Users } from '@lucide/svelte';
	import { themeStore } from '$lib/stores/theme.svelte';

	let {
		displayName,
		activeRole,
		classroomCount,
		homeworkCount,
		connectionCount,
		onJoinClassroomClick
	}: {
		displayName: string;
		activeRole: 'coach' | 'student';
		classroomCount: number;
		homeworkCount: number;
		connectionCount: number;
		onJoinClassroomClick?: () => void;
	} = $props();

	let faceColor = $derived(themeStore.isDark ? '#FFFDF8' : '#1E1B18');

	let greetingLabel = $derived.by(() => {
		const hr = new Date().getHours();
		if (hr < 12) return 'Good morning';
		if (hr < 17) return 'Good afternoon';
		return 'Good evening';
	});

	let dateLabel = $derived(
		new Date().toLocaleDateString('en-US', {
			weekday: 'short',
			month: 'short',
			day: 'numeric'
		})
	);
</script>

<section
	class="flex flex-wrap items-center justify-between gap-4 rounded-lg border p-5 shadow-sm"
	style="background-color: var(--bg-card); border-color: var(--border-subtle);"
>
	<div class="flex min-w-0 items-center gap-4">
		<svg
			viewBox="0 0 64 76"
			class="h-14 w-12 shrink-0 select-none"
			aria-hidden="true"
		>
			<circle cx="32" cy="10" r="5" fill="color-mix(in srgb, var(--bg-elevated) 70%, var(--accent-brand) 30%)" stroke="var(--border-subtle)" stroke-width="1.5" />
			<path
				d="M32 16 C18 25, 14 42, 19 56 C22 62, 42 62, 45 56 C50 42, 46 25, 32 16 Z"
				fill="color-mix(in srgb, var(--bg-elevated) 75%, var(--accent-brand) 25%)"
				stroke="var(--border-subtle)"
				stroke-width="1.5"
			/>
			<rect x="17" y="57" width="30" height="6" rx="3" fill="var(--bg-elevated)" stroke="var(--border-subtle)" stroke-width="1.5" />
			<rect x="13" y="64" width="38" height="7" rx="3.5" fill="var(--bg-elevated)" stroke="var(--border-subtle)" stroke-width="1.5" />
			<circle cx="26.5" cy="37" r="2.2" fill={faceColor} />
			<circle cx="37.5" cy="37" r="2.2" fill={faceColor} />
			<path d="M25.5 44 Q32 50 38.5 44" fill="none" stroke={faceColor} stroke-width="2.2" stroke-linecap="round" />
		</svg>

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
