<script lang="ts">
	import { page } from '$app/stores';
	import type { AcademyStudent } from '$lib/academy/types';
	import type { AcademyCourse } from '$lib/academy/types';

	let { data } = $props();

	const totalPages = $derived(Math.max(1, Math.ceil((data.total ?? 0) / (data.pageSize ?? 20))));
	const hasPrev = $derived((data.page ?? 1) > 1);
	const hasNext = $derived((data.page ?? 1) < totalPages);

	function buildQuery(pageNum: number) {
		const u = new URL($page.url);
		u.searchParams.set('page', String(pageNum));
		if ((data.search ?? '').trim()) u.searchParams.set('search', (data.search ?? '').trim());
		if (data.courseId) u.searchParams.set('course', data.courseId);
		if (data.status) u.searchParams.set('status', data.status);
		if (data.archived) u.searchParams.set('archived', '1');
		return u.search;
	}

	const hasActiveFilters = $derived(
		((data.search ?? '').trim() !== '' || !!data.courseId || !!data.status || !!data.archived)
	);
	const clearFiltersHref = $derived('/academy/students');

	function exportCSV() {
		const headers = ['student_id', 'full_name', 'email', 'phone', 'status', 'created_at'];
		const rows = (data.students ?? []).map((s: AcademyStudent) => [s.student_id, s.full_name, s.email, s.phone ?? '', s.status, s.created_at ?? '']);
		const csv = [headers.join(','), ...rows.map((r: string[]) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))].join('\n');
		const blob = new Blob([csv], { type: 'text/csv' });
		const a = document.createElement('a');
		a.href = URL.createObjectURL(blob);
		a.download = `academy-students-${new Date().toISOString().slice(0, 10)}.csv`;
		a.click();
		URL.revokeObjectURL(a.href);
	}
</script>

<svelte:head>
	<title>Students – Sophnex Academy</title>
</svelte:head>

<div class="min-w-0 space-y-6">
	<div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
		<div>
			<h1 class="text-xl font-bold tracking-tight text-white sm:text-2xl" style="font-family: var(--academy-font-heading);">Students</h1>
			<p class="mt-1 text-sm text-white/70">Search, filter, and manage students</p>
		</div>
		<div class="flex flex-wrap gap-2">
			<a href="/academy/students/new" class="academy-btn-primary inline-flex items-center justify-center rounded-xl bg-[var(--academy-coral)] px-4 py-2.5 text-sm font-semibold text-white shadow-lg">Add student</a>
			<button type="button" onclick={exportCSV} class="academy-btn-secondary inline-flex items-center rounded-xl border border-white/20 bg-white/5 px-4 py-2.5 text-sm font-medium text-white">Export CSV</button>
		</div>
	</div>

	<div class="academy-card-hover overflow-hidden rounded-2xl border border-white/10 p-4 sm:p-5" style="background: var(--academy-card);">
		<h2 class="mb-4 text-sm font-semibold uppercase tracking-wider text-white/70">Filters</h2>
		<form method="get" action="/academy/students" class="flex flex-wrap items-end gap-4">
			<input type="hidden" name="page" value="1" />
			<div class="min-w-[12rem] flex-1 sm:min-w-0 sm:max-w-xs">
				<label for="search" class="mb-1 block text-xs font-medium text-white/60">Search</label>
				<input
					id="search"
					name="search"
					type="search"
					value={data.search ?? ''}
					placeholder="Name, email, or student ID"
					class="academy-input w-full rounded-xl border border-white/20 bg-white/5 px-3 py-2.5 text-white placeholder-white/40 focus:border-[var(--academy-steel)] focus:outline-none focus:ring-2 focus:ring-[var(--academy-steel)]/40"
				/>
			</div>
			<div class="w-full sm:w-44">
				<label for="course" class="mb-1 block text-xs font-medium text-white/60">Course</label>
				<select
					id="course"
					name="course"
					value={data.courseId ?? ''}
					class="academy-input w-full rounded-xl border border-white/20 bg-white/5 px-3 py-2.5 text-white focus:border-[var(--academy-steel)] focus:outline-none focus:ring-2 focus:ring-[var(--academy-steel)]/40"
				>
					<option value="">All courses</option>
					{#each (data.courses ?? []) as c}
						<option value={c.id}>{c.name}</option>
					{/each}
				</select>
			</div>
			<div class="w-full sm:w-40">
				<label for="status" class="mb-1 block text-xs font-medium text-white/60">Status</label>
				<select
					id="status"
					name="status"
					value={data.status ?? ''}
					class="academy-input w-full rounded-xl border border-white/20 bg-white/5 px-3 py-2.5 text-white focus:border-[var(--academy-steel)] focus:outline-none focus:ring-2 focus:ring-[var(--academy-steel)]/40"
				>
					<option value="">All statuses</option>
					<option value="active">Active</option>
					<option value="graduated">Graduated</option>
					<option value="suspended">Suspended</option>
				</select>
			</div>
			<div class="flex min-h-[2.75rem] items-center gap-3">
				<label class="flex cursor-pointer items-center gap-2">
					<input
						id="archived"
						name="archived"
						type="checkbox"
						value="1"
						checked={data.archived}
						class="academy-checkbox rounded border-white/20 bg-white/5 text-[var(--academy-steel)]"
					/>
					<span class="text-sm text-white/80">Include archived</span>
				</label>
			</div>
			<div class="flex flex-wrap items-center gap-2">
				<button type="submit" class="academy-btn-primary rounded-xl bg-[var(--academy-steel)] px-4 py-2.5 text-sm font-medium text-white shadow-lg hover:opacity-95">
					Apply filters
				</button>
				{#if hasActiveFilters}
					<a href={clearFiltersHref} class="academy-btn-secondary rounded-xl border border-white/20 bg-white/5 px-4 py-2.5 text-sm font-medium text-white hover:bg-white/10">
						Clear filters
					</a>
				{/if}
			</div>
		</form>
	</div>

	<div class="overflow-x-auto rounded-2xl border border-white/10" style="background: var(--academy-card);">
		<table class="min-w-full text-left text-sm">
			<thead>
				<tr class="border-b border-white/10">
					<th class="px-4 py-3 font-semibold text-white/90">Student ID</th>
					<th class="px-4 py-3 font-semibold text-white/90">Name</th>
					<th class="px-4 py-3 font-semibold text-white/90">Email</th>
					<th class="px-4 py-3 font-semibold text-white/90">Status</th>
					<th class="px-4 py-3 font-semibold text-white/90">Registered</th>
					<th class="px-4 py-3 font-semibold text-white/90"></th>
				</tr>
			</thead>
			<tbody>
				{#each (data.students ?? []) as s (s.id)}
					<tr class="border-b border-white/5 hover:bg-white/5">
						<td class="px-4 py-3 font-mono text-white/90">{s.student_id}</td>
						<td class="px-4 py-3 text-white">{s.full_name}</td>
						<td class="px-4 py-3 text-white/80">{s.email}</td>
						<td class="px-4 py-3">
							<span class="rounded-full px-2.5 py-0.5 text-xs font-medium {s.status === 'active' ? 'bg-[var(--academy-aqua)]/20 text-[var(--academy-aqua)]' : s.status === 'graduated' ? 'bg-white/20 text-white/80' : 'bg-[var(--academy-coral)]/20 text-[var(--academy-coral)]'}">{s.status}</span>
						</td>
						<td class="px-4 py-3 text-white/60">{(s.registered_at ?? s.created_at) ? new Date(s.registered_at ?? s.created_at ?? '').toLocaleDateString() : '—'}</td>
						<td class="px-4 py-3">
							<a href="/academy/students/{s.id}" class="font-medium text-[var(--academy-coral)] hover:underline">View</a>
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>

	{#if (data.students?.length ?? 0) === 0}
		<div class="rounded-2xl border border-white/10 p-8 text-center" style="background: var(--academy-card);">
			<p class="text-white/70">No students match your filters.</p>
		</div>
	{:else}
		<nav class="flex items-center justify-between">
			<p class="text-sm text-white/70">Page {data.page} of {totalPages} · {data.total} total</p>
			<div class="flex gap-2">
				{#if hasPrev}
					<a href="/academy/students{buildQuery(data.page - 1)}" class="academy-btn-secondary rounded-xl border border-white/20 bg-white/5 px-4 py-2 text-sm font-medium text-white">Previous</a>
				{/if}
				{#if hasNext}
					<a href="/academy/students{buildQuery(data.page + 1)}" class="academy-btn-secondary rounded-xl border border-white/20 bg-white/5 px-4 py-2 text-sm font-medium text-white">Next</a>
				{/if}
			</div>
		</nav>
	{/if}
</div>
