<script lang="ts">
	import StatusBadge from '$lib/components/StatusBadge.svelte';
	import { formatCurrency } from '$lib/invoice/currency';

	let { data } = $props();
</script>

<svelte:head>
	<title>{data.staff?.full_name ?? 'Staff'} – Dashboard</title>
</svelte:head>

{#if data.notFound || !data.staff}
	<p class="text-[var(--text-secondary)]">Staff not found.</p>
	<a href="/dashboard/staff" class="text-[var(--brand)] underline hover:no-underline">Back to staff</a>
{:else}
	<div class="space-y-6">
		<div class="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
			<div>
				<h1 class="text-2xl font-bold tracking-tight text-[var(--text-primary)]">{data.staff.full_name ?? '—'}</h1>
				<p class="mt-1 text-[var(--text-muted)]">{data.staff.role ?? '—'}</p>
				<StatusBadge status={data.staff.status ?? 'active'} variant="staff" />
			</div>
			<a href="/dashboard/staff/{data.staff.id}/edit" class="rounded-xl px-4 py-2 text-sm font-semibold text-white shadow-[var(--shadow)] transition-[var(--transition)] hover:opacity-95" style="background: linear-gradient(135deg, var(--brand) 0%, var(--brand-light) 100%);">Edit</a>
		</div>

		<dl class="grid gap-4 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-6 shadow-[var(--shadow)] sm:grid-cols-2">
			<div>
				<dt class="text-sm text-[var(--text-muted)]">Email</dt>
				<dd class="font-medium text-[var(--text-primary)]">{data.staff.email ?? '—'}</dd>
			</div>
			<div>
				<dt class="text-sm text-[var(--text-muted)]">Phone</dt>
				<dd class="font-medium text-[var(--text-primary)]">{data.staff.phone ?? '—'}</dd>
			</div>
			<div>
				<dt class="text-sm text-[var(--text-muted)]">Employment type</dt>
				<dd class="font-medium text-[var(--text-primary)]">{data.staff.employment_type ?? '—'}</dd>
			</div>
			<div>
				<dt class="text-sm text-[var(--text-muted)]">Salary</dt>
				<dd class="font-medium text-[var(--text-primary)]">{data.staff.salary != null ? formatCurrency(data.staff.salary) : '—'}</dd>
			</div>
		</dl>

		{#if (data.staffProjects?.length ?? 0) > 0}
			<div class="rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-6 shadow-[var(--shadow)]">
				<h2 class="mb-4 text-lg font-semibold text-[var(--text-primary)]">Projects</h2>
				<ul class="space-y-2">
					{#each data.staffProjects as assignment}
						<li class="flex items-center justify-between gap-4 rounded-xl border border-[var(--border)] bg-white px-4 py-3">
							<div>
								<a href="/dashboard/projects/{assignment.project_id}" class="font-medium text-[var(--brand)] hover:underline">{assignment.project_name ?? 'Unnamed project'}</a>
								{#if assignment.role}
									<span class="ml-2 text-sm text-[var(--text-muted)]">· {assignment.role}</span>
								{/if}
							</div>
							{#if assignment.hourly_rate != null}
								<span class="text-sm tabular-nums text-[var(--text-secondary)]">{formatCurrency(assignment.hourly_rate)}/hr</span>
							{/if}
						</li>
					{/each}
				</ul>
			</div>
		{:else}
			<div class="rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-6 shadow-[var(--shadow)]">
				<h2 class="mb-2 text-lg font-semibold text-[var(--text-primary)]">Projects</h2>
				<p class="text-sm text-[var(--text-muted)]">Not assigned to any project yet.</p>
			</div>
		{/if}
	</div>
{/if}
