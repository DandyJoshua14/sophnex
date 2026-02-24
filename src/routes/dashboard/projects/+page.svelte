<script lang="ts">
	import { page } from '$app/stores';
	import StatusBadge from '$lib/components/StatusBadge.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import { formatCurrency } from '$lib/invoice/currency';

	let { data } = $props();

	function buildUrl(params: Record<string, string>) {
		const u = new URL($page.url);
		Object.entries(params).forEach(([k, v]) => {
			if (v) u.searchParams.set(k, v);
			else u.searchParams.delete(k);
		});
		u.searchParams.delete('page');
		return u.pathname + u.search;
	}
</script>

<svelte:head>
	<title>Projects – Dashboard</title>
</svelte:head>

<div class="space-y-8">
	<div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
		<div>
			<h1 class="text-2xl font-bold tracking-tight text-[var(--text-primary)]">Projects</h1>
			<p class="mt-1 text-sm text-[var(--text-muted)]">Track projects and budgets</p>
		</div>
		<a
			href="/dashboard/projects/new"
			class="inline-flex items-center justify-center rounded-xl px-5 py-2.5 text-sm font-semibold text-white shadow-[var(--shadow)] transition-[var(--transition)] hover:opacity-95"
			style="background: linear-gradient(135deg, var(--brand) 0%, var(--brand-light) 100%);"
		>
			New project
		</a>
	</div>

	<form method="get" action="/dashboard/projects" class="flex flex-wrap items-center gap-3">
		<select name="status" class="rounded-xl border border-[var(--border)] bg-white px-4 py-2.5 text-sm text-[var(--text-primary)] shadow-[var(--shadow-sm)]">
			<option value="">All statuses</option>
			<option value="planning" selected={data.status === 'planning'}>Planning</option>
			<option value="ongoing" selected={data.status === 'ongoing'}>Ongoing</option>
			<option value="completed" selected={data.status === 'completed'}>Completed</option>
			<option value="on-hold" selected={data.status === 'on-hold'}>On hold</option>
		</select>
		<button type="submit" class="rounded-xl border border-[var(--border)] bg-white px-4 py-2.5 text-sm font-medium text-[var(--text-primary)] shadow-[var(--shadow-sm)] hover:bg-[var(--brand-muted)]">Filter</button>
	</form>

	<div class="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] shadow-[var(--shadow)]">
		<table class="min-w-full divide-y divide-[var(--border)] text-left text-sm">
			<thead>
				<tr style="background: linear-gradient(90deg, var(--brand-muted) 0%, transparent 100%);">
					<th class="px-5 py-4 font-semibold text-[var(--text-primary)]">Name</th>
					<th class="px-5 py-4 font-semibold text-[var(--text-primary)]">Client</th>
					<th class="px-5 py-4 font-semibold text-[var(--text-primary)]">Status</th>
					<th class="px-5 py-4 font-semibold text-[var(--text-primary)] text-right">Budget</th>
					<th class="px-5 py-4 font-semibold text-[var(--text-primary)] text-right">Spent</th>
					<th class="px-5 py-4 font-semibold text-[var(--text-primary)]">Due</th>
				</tr>
			</thead>
			<tbody class="divide-y divide-[var(--border)] bg-white">
				{#if (data.projects?.length ?? 0) === 0}
					<tr>
						<td colspan={6} class="p-0">
							<EmptyState title="No projects found" description="Create your first project to get started." actionLabel="New project" actionHref="/dashboard/projects/new" icon="folder" />
						</td>
					</tr>
				{:else}
					{#each data.projects ?? [] as proj}
						<tr class="transition-[var(--transition)] hover:bg-[var(--brand-muted)]/30">
							<td class="px-5 py-4"><a href="/dashboard/projects/{proj.id}" class="font-medium text-[var(--text-primary)] hover:text-[var(--brand)]">{proj.name ?? '—'}</a></td>
							<td class="px-5 py-4 text-[var(--text-secondary)]">{proj.client_name ?? '—'}</td>
							<td class="px-5 py-4"><StatusBadge status={proj.status ?? 'planning'} variant="project" /></td>
							<td class="px-5 py-4 text-right tabular-nums font-medium text-[var(--text-primary)]">{proj.budget != null ? formatCurrency(proj.budget) : '—'}</td>
							<td class="px-5 py-4 text-right tabular-nums text-[var(--text-secondary)]">{proj.amount_spent != null ? formatCurrency(proj.amount_spent) : '—'}</td>
							<td class="px-5 py-4 text-[var(--text-secondary)]">{proj.due_date ? new Date(proj.due_date).toLocaleDateString() : '—'}</td>
						</tr>
					{/each}
				{/if}
			</tbody>
		</table>
	</div>

	{#if data.totalPages > 1}
		<div class="flex flex-wrap items-center justify-between gap-4 pt-2">
			<p class="text-sm text-[var(--text-muted)]">Page {data.page} of {data.totalPages} ({data.total} total)</p>
			<div class="flex gap-2">
				{#if data.page > 1}
					<a href="{buildUrl({})}&page={data.page - 1}" class="rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm font-medium shadow-[var(--shadow-sm)] hover:bg-[var(--brand-muted)]">Previous</a>
				{/if}
				{#if data.page < data.totalPages}
					<a href="{buildUrl({})}&page={data.page + 1}" class="rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm font-medium shadow-[var(--shadow-sm)] hover:bg-[var(--brand-muted)]">Next</a>
				{/if}
			</div>
		</div>
	{/if}
</div>
