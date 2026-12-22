<section id="two-views" class="mx-auto w-full max-w-6xl py-10">
	<div class="max-w-2xl space-y-2">
		<h2 class="text-2xl font-bold tracking-tight" style="color: var(--text-primary);">
			One lesson. Two views.
		</h2>
		<p class="text-sm leading-relaxed" style="color: var(--text-muted);">
			Prepared chapters stay on the server inside the room's Durable Object. Students only receive
			the moves you have actually reached, never the answers waiting further down the tree.
		</p>
	</div>

	<div class="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-2">
		<div
			class="rounded-lg border p-5 shadow-sm"
			style="background-color: var(--bg-card); border-color: var(--border-subtle);"
		>
			<div class="flex items-center justify-between gap-2 border-b pb-3" style="border-color: var(--border-subtle);">
				<span class="inline-flex items-center gap-2 text-xs font-bold" style="color: var(--text-primary);">
					<span class="h-2 w-2 rounded-full" style="background-color: var(--accent-brand);"></span>
					<span>Coach view</span>
				</span>
				<span class="text-xs font-medium" style="color: var(--text-muted);">Morphy Opera Game</span>
			</div>

			<div class="mt-4 space-y-3 text-xs">
				<div class="flex flex-wrap items-center gap-1.5 font-mono">
					<span style="color: var(--text-muted);">6.</span>
					<span class="rounded-md px-1.5 py-0.5" style="background-color: var(--bg-elevated); color: var(--text-primary);">Bc4</span>
					<span class="rounded-md px-1.5 py-0.5" style="background-color: var(--bg-elevated); color: var(--text-primary);">Nf6</span>
					<span style="color: var(--text-muted);">7.</span>
					<span class="rounded-md px-1.5 py-0.5 font-bold text-[#FFFDF8]" style="background-color: #185A3F;">Qb3</span>
					<span style="color: var(--text-muted);">7... Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5!!</span>
				</div>

				<div
					class="rounded-md border px-3 py-2 font-mono text-[11px]"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-muted);"
				>
					Coach sideline: (7... Qd7 8. Qxb7)
				</div>

				<div
					class="rounded-md border px-3 py-2 text-xs"
					style="background-color: var(--bg-canvas); border-color: var(--border-subtle); color: var(--text-primary);"
				>
					<span class="font-semibold" style="color: var(--accent-brand);">Private coach note:</span>
					Ask whether Black should defend b7 or f7 before revealing the sacrifice.
				</div>
			</div>
		</div>

		<div
			class="rounded-lg border p-5 shadow-sm"
			style="background-color: var(--bg-card); border-color: var(--border-subtle);"
		>
			<div class="flex items-center justify-between gap-2 border-b pb-3" style="border-color: var(--border-subtle);">
				<span class="inline-flex items-center gap-2 text-xs font-bold" style="color: var(--text-primary);">
					<span class="h-2 w-2 rounded-full" style="background-color: var(--accent-action);"></span>
					<span>Student view</span>
				</span>
				<span class="text-xs font-medium" style="color: var(--text-muted);">Played-Only mode</span>
			</div>

			<div class="mt-4 space-y-3 text-xs">
				<div class="flex flex-wrap items-center gap-1.5 font-mono">
					<span style="color: var(--text-muted);">6.</span>
					<span class="rounded-md px-1.5 py-0.5" style="background-color: var(--bg-elevated); color: var(--text-primary);">Bc4</span>
					<span class="rounded-md px-1.5 py-0.5" style="background-color: var(--bg-elevated); color: var(--text-primary);">Nf6</span>
					<span style="color: var(--text-muted);">7.</span>
					<span class="rounded-md px-1.5 py-0.5 font-bold text-[#FFFDF8]" style="background-color: #185A3F;">Qb3</span>
				</div>

				<div
					class="rounded-md border border-dashed px-3 py-3 text-xs"
					style="background-color: var(--bg-elevated); border-color: var(--border-subtle); color: var(--text-muted);"
				>
					Next moves appear when your coach plays them. Future sidelines and private coach notes are
					stripped before leaving the server.
				</div>
			</div>
		</div>
	</div>
</section>
