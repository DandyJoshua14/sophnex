<script lang="ts">
	import { formatCurrency } from '$lib/invoice/currency';
	import type { AcademyCourse } from '$lib/academy/types';

	let { data } = $props();
</script>

<svelte:head>
	<title>Courses – Sophnex Academy</title>
</svelte:head>

<div class="min-w-0 space-y-6">
	<div class="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
		<div>
			<h1 class="text-xl font-bold tracking-tight text-white sm:text-2xl" style="font-family: var(--academy-font-heading);">Courses</h1>
			<p class="mt-1 text-sm text-white/70">Manage academy courses</p>
		</div>
		<a href="/academy/courses/new" class="academy-btn-primary inline-flex items-center justify-center rounded-xl bg-[var(--academy-coral)] px-4 py-2.5 text-sm font-semibold text-white shadow-lg">Add course</a>
	</div>

	<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
		{#each (data.courses ?? []) as course (course.id)}
			<div class="academy-card-hover overflow-hidden rounded-2xl border border-white/10" style="background: var(--academy-card);">
				<div class="p-4 sm:p-5">
					<div class="flex items-start justify-between gap-2">
						<h2 class="text-lg font-semibold text-white" style="font-family: var(--academy-font-heading);">{course.name}</h2>
						<span class="shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium {course.active ? 'bg-[var(--academy-aqua)]/20 text-[var(--academy-aqua)]' : 'bg-white/10 text-white/60'}">{course.active ? 'Active' : 'Inactive'}</span>
					</div>
					{#if course.description}
						<p class="mt-2 line-clamp-2 text-sm text-white/70">{course.description}</p>
					{/if}
					<div class="mt-4 flex flex-wrap items-center gap-3 text-sm">
						{#if course.duration}
							<span class="text-white/60">{course.duration}</span>
						{/if}
						<span class="font-semibold tabular-nums text-[var(--academy-aqua)]">{formatCurrency(course.price ?? 0)}</span>
					</div>
					<div class="mt-4">
						<a href="/academy/courses/{course.id}/edit" class="academy-btn-secondary inline-flex rounded-lg border border-white/20 bg-white/5 px-3 py-1.5 text-sm font-medium text-white">Edit</a>
					</div>
				</div>
			</div>
		{/each}
	</div>
	{#if (data.courses?.length ?? 0) === 0}
		<div class="academy-card-hover rounded-2xl border border-white/10 p-10 text-center" style="background: var(--academy-card);">
			<p class="text-white/70">No courses yet. Run the academy migration to seed predefined courses, or add one.</p>
			<a href="/academy/courses/new" class="academy-btn-primary mt-4 inline-flex rounded-xl bg-[var(--academy-coral)] px-4 py-2.5 text-sm font-semibold text-white shadow-lg">Add first course</a>
		</div>
	{/if}
</div>
