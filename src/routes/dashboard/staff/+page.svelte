<script lang="ts">
	import { page } from '$app/stores';
	import StatusBadge from '$lib/components/StatusBadge.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import { formatCurrency } from '$lib/invoice/currency';
	import { toast } from '$lib/stores/toast';
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';

	let { data } = $props();

	onMount(() => {
		const added = $page.url.searchParams.get('added') === '1';
		const updated = $page.url.searchParams.get('updated') === '1';
		if (added) {
			toast.success('Staff member added successfully');
		} else if (updated) {
			toast.success('Staff member updated successfully');
		}
		if (added || updated) {
			const url = new URL($page.url);
			url.searchParams.delete('added');
			url.searchParams.delete('updated');
			goto(url.pathname + url.search, { replaceState: true });
		}
	});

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
	<title>Staff – Dashboard</title>
</svelte:head>

<div class="min-w-0 space-y-6">
	<div
		class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
		data-tour="page-intro"
	>
		<div class="min-w-0">
			<h1 class="text-xl font-bold tracking-tight text-[var(--text-primary)] sm:text-2xl">Staff</h1>
			<p class="mt-0.5 text-sm text-[var(--text-muted)]">Manage team and roles</p>
		</div>
		<a
			href="/dashboard/staff/new"
			data-tour="primary-action"
			class="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-[var(--shadow)] transition-[var(--transition)] hover:opacity-95"
			style="background: linear-gradient(135deg, var(--brand) 0%, var(--brand-light) 100%);"
		>
			Add staff
		</a>
	</div>

	<form method="get" action="/dashboard/staff" class="flex min-w-0 flex-wrap items-center gap-2">
		<input
			type="search"
			name="q"
			value={data.search ?? ''}
			placeholder="Search by name..."
			class="min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm shadow-[var(--shadow-sm)] sm:w-48 sm:flex-initial"
		/>
		<select
			name="role"
			class="min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm shadow-[var(--shadow-sm)] sm:flex-initial"
		>
			<option value="">All roles</option>
			<option value="Developer" selected={data.role === 'Developer'}>Developer</option>
			<option value="Designer" selected={data.role === 'Designer'}>Designer</option>
			<option value="Manager" selected={data.role === 'Manager'}>Manager</option>
			<option value="Admin" selected={data.role === 'Admin'}>Admin</option>
		</select>
		<select
			name="status"
			class="min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm shadow-[var(--shadow-sm)] sm:flex-initial"
		>
			<option value="">All statuses</option>
			<option value="active" selected={data.status === 'active'}>Active</option>
			<option value="inactive" selected={data.status === 'inactive'}>Inactive</option>
		</select>
		<button
			type="submit"
			class="min-h-[44px] flex-1 rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm font-medium shadow-[var(--shadow-sm)] hover:bg-[var(--brand-muted)] sm:flex-initial"
			>Filter</button
		>
	</form>

	<div
		class="min-w-0 overflow-x-auto rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] shadow-[var(--shadow)]"
		data-tour="records-table"
		style="-webkit-overflow-scrolling: touch;"
	>
		<table class="min-w-[680px] divide-y divide-[var(--border)] text-left text-sm">
			<thead>
				<tr style="background: linear-gradient(90deg, var(--brand-muted) 0%, transparent 100%);">
					<th class="px-3 py-3 font-semibold text-[var(--text-primary)] sm:px-4 sm:py-3.5">Name</th>
					<th class="px-3 py-3 font-semibold text-[var(--text-primary)] sm:px-4 sm:py-3.5">Role</th>
					<th class="px-3 py-3 font-semibold text-[var(--text-primary)] sm:px-4 sm:py-3.5">Email</th
					>
					<th class="px-3 py-3 font-semibold text-[var(--text-primary)] sm:px-4 sm:py-3.5">Shop</th>
					<th class="px-3 py-3 font-semibold text-[var(--text-primary)] sm:px-4 sm:py-3.5">Type</th>
					<th
						class="px-3 py-3 text-right font-semibold text-[var(--text-primary)] sm:px-4 sm:py-3.5"
						>Salary</th
					>
					<th class="px-3 py-3 font-semibold text-[var(--text-primary)] sm:px-4 sm:py-3.5"
						>Status</th
					>
				</tr>
			</thead>
			<tbody class="divide-y divide-[var(--border)] bg-white">
				{#if (data.staff?.length ?? 0) === 0}
					<tr>
						<td colspan={7} class="p-0">
							<EmptyState
								title="No staff found"
								description="Add your first team member to get started."
								actionLabel="Add staff"
								actionHref="/dashboard/staff/new"
								icon="users"
							/>
						</td>
					</tr>
				{:else}
					{#each data.staff ?? [] as s}
						<tr class="transition-[var(--transition)] hover:bg-[var(--brand-muted)]/30">
							<td class="px-3 py-3 sm:px-4"
								><a
									href="/dashboard/staff/{s.id}"
									class="font-medium text-[var(--text-primary)] hover:text-[var(--brand)]"
									>{s.full_name ?? '—'}</a
								></td
							>
							<td class="px-3 py-3 text-[var(--text-secondary)] sm:px-4">{s.role ?? '—'}</td>
							<td class="px-3 py-3 text-[var(--text-secondary)] sm:px-4">{s.email ?? '—'}</td>
							<td class="px-3 py-3 text-[var(--text-secondary)] sm:px-4"
								>{(s as unknown as { branch_name?: string | null }).branch_name ?? '—'}</td
							>
							<td class="px-3 py-3 sm:px-4"
								><StatusBadge status={s.employment_type ?? 'full-time'} variant="staff" /></td
							>
							<td
								class="px-3 py-3 text-right font-medium text-[var(--text-primary)] tabular-nums sm:px-4"
								>{s.salary != null ? formatCurrency(s.salary) : '—'}</td
							>
							<td class="px-3 py-3 sm:px-4"
								><StatusBadge status={s.status ?? 'active'} variant="staff" /></td
							>
						</tr>
					{/each}
				{/if}
			</tbody>
		</table>
	</div>

	{#if data.totalPages > 1}
		<div class="flex min-w-0 flex-wrap items-center justify-between gap-3 sm:gap-4">
			<p class="text-xs text-[var(--text-muted)] sm:text-sm">
				Page {data.page} of {data.totalPages} ({data.total} total)
			</p>
			<div class="flex gap-2">
				{#if data.page > 1}
					<a
						href="{buildUrl({})}&page={data.page - 1}"
						class="min-h-[44px] min-w-[44px] rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm font-medium shadow-[var(--shadow-sm)] hover:bg-[var(--brand-muted)]"
						>Previous</a
					>
				{/if}
				{#if data.page < data.totalPages}
					<a
						href="{buildUrl({})}&page={data.page + 1}"
						class="min-h-[44px] min-w-[44px] rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm font-medium shadow-[var(--shadow-sm)] hover:bg-[var(--brand-muted)]"
						>Next</a
					>
				{/if}
			</div>
		</div>
	{/if}
</div>
