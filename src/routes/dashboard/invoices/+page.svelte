<script lang="ts">
	import { page } from '$app/stores';
	import { goto } from '$app/navigation';
	import StatusBadge from '$lib/components/StatusBadge.svelte';
	import ConfirmDialog from '$lib/components/ConfirmDialog.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import ActionsPopover from '$lib/components/ActionsPopover.svelte';
	import { formatCurrency } from '$lib/invoice/currency';
	import { toast } from '$lib/stores/toast';
	import type { InvoiceRecord } from '$lib/invoice/types';
	import type { ActionItem } from '$lib/components/ActionsPopover.svelte';

	let { data } = $props();

	let confirmDelete = $state<{ open: boolean; id: string }>({ open: false, id: '' });
	let confirmStatus = $state<{ open: boolean; id: string; status: string }>({ open: false, id: '', status: '' });

	const columns = [
		{ key: 'id', label: 'Invoice ID', sortKey: 'date_created' as const },
		{ key: 'client_name', label: 'Client' },
		{ key: 'total_amount', label: 'Total', sortKey: 'total_amount' as const },
		{ key: 'paid_remaining', label: 'Paid / Left' },
		{ key: 'status', label: 'Status' },
		{ key: 'date_created', label: 'Date' }
	];

	function buildUrl(params: Record<string, string>) {
		const u = new URL($page.url);
		Object.entries(params).forEach(([k, v]) => {
			if (v) u.searchParams.set(k, v);
			else u.searchParams.delete(k);
		});
		u.searchParams.delete('page');
		return u.pathname + u.search;
	}

	function handleSort(key: string) {
		const dir = data.sortBy === key && data.sortDir === 'desc' ? 'asc' : 'desc';
		goto(buildUrl({ sort: key, dir }) + '&page=1');
	}

	async function doDelete(id: string) {
		const res = await fetch(`/dashboard/invoices/${id}/delete`, { method: 'POST' });
		if (res.ok) {
			toast.success('Invoice deleted');
			goto($page.url.pathname + $page.url.search, { invalidateAll: true });
		} else toast.error('Failed to delete');
	}

	async function doUpdateStatus(id: string, status: string) {
		const res = await fetch(`/dashboard/invoices/${id}/status`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }) });
		if (res.ok) {
			toast.success('Status updated');
			goto($page.url.pathname + $page.url.search, { invalidateAll: true });
		} else toast.error('Failed to update status');
	}

	function getInvoiceLink(id: string): string {
		if (typeof window !== 'undefined') return `${window.location.origin}/invoice/${id}`;
		return `${$page.url.origin}/invoice/${id}`;
	}

	async function shareInvoice(id: string) {
		const url = getInvoiceLink(id);
		try {
			await navigator.clipboard.writeText(url);
			toast.success('Invoice link copied to clipboard');
		} catch {
			toast.error('Failed to copy link');
		}
	}

	function actionsFor(inv: InvoiceRecord): ActionItem[] {
		const base: ActionItem[] = [
			{ label: 'View', href: `/invoice/${inv.id}`, icon: 'view' },
			{ label: 'Edit', href: `/dashboard/invoices/${inv.id}/edit`, icon: 'edit' },
			{
				label: 'Share',
				icon: 'share',
				onclick: () => shareInvoice(inv.id)
			}
		];
		if (inv.status !== 'paid') {
			base.push({
				label: 'Mark paid',
				icon: 'check',
				onclick: () => {
					confirmStatus = { open: true, id: inv.id, status: 'paid' };
				}
			});
		}
		base.push({
			label: 'Delete',
			icon: 'trash',
			danger: true,
			onclick: () => {
				confirmDelete = { open: true, id: inv.id };
			}
		});
		return base;
	}
</script>

<svelte:head>
	<title>Invoices – Dashboard</title>
</svelte:head>

<div class="space-y-6">
	<div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
		<div>
			<h1 class="text-2xl font-bold tracking-tight text-[var(--text-primary)]">Invoices</h1>
			<p class="mt-0.5 text-sm text-[var(--text-muted)]">Create and manage invoices</p>
		</div>
		<a
			href="/dashboard/invoices/new"
			class="inline-flex items-center justify-center rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-[var(--shadow)] transition-[var(--transition)] hover:opacity-95"
			style="background: linear-gradient(135deg, var(--brand) 0%, var(--brand-light) 100%);"
		>
			New invoice
		</a>
	</div>

	<div class="flex flex-wrap items-center gap-2">
		<form method="get" action="/dashboard/invoices" class="flex flex-wrap gap-2">
			<input type="hidden" name="sort" value={data.sortBy} />
			<input type="hidden" name="dir" value={data.sortDir} />
			<input
				type="search"
				name="q"
				value={data.search ?? ''}
				placeholder="Search by ID or client..."
				class="w-48 rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm text-[var(--text-primary)] shadow-[var(--shadow-sm)] focus:border-[var(--brand)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/20"
			/>
			<select
				name="status"
				class="rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm text-[var(--text-primary)] shadow-[var(--shadow-sm)] focus:border-[var(--brand)] focus:outline-none"
			>
				<option value="">All statuses</option>
				<option value="unpaid" selected={data.status === 'unpaid'}>Unpaid</option>
				<option value="sent" selected={data.status === 'sent'}>Sent</option>
				<option value="paid" selected={data.status === 'paid'}>Paid</option>
			</select>
			<button
				type="submit"
				class="rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm font-medium text-[var(--text-primary)] shadow-[var(--shadow-sm)] transition-[var(--transition)] hover:bg-[var(--brand-muted)]"
			>
				Filter
			</button>
		</form>
	</div>

	<div class="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] shadow-[var(--shadow)]">
		<table class="min-w-full divide-y divide-[var(--border)] text-left text-sm">
			<thead>
				<tr style="background: linear-gradient(90deg, var(--brand-muted) 0%, transparent 100%);">
					{#each columns as col}
						<th class="px-4 py-3.5 font-semibold text-[var(--text-primary)] {col.key === 'total_amount' || col.key === 'paid_remaining' ? 'text-center' : ''}">
							{#if col.sortKey}
								<button type="button" onclick={() => handleSort(col.sortKey!)} class="transition-[var(--transition)] hover:text-[var(--brand)]">
									{col.label} {data.sortBy === col.sortKey ? (data.sortDir === 'asc' ? '↑' : '↓') : ''}
								</button>
							{:else}
								{col.label}
							{/if}
						</th>
					{/each}
					<th class="px-4 py-3.5 font-semibold text-[var(--text-primary)]">Actions</th>
				</tr>
			</thead>
			<tbody class="divide-y divide-[var(--border)] bg-white">
				{#if (data.invoices?.length ?? 0) === 0}
					<tr>
						<td colspan={7} class="px-4 py-12 text-center">
							<EmptyState title="No invoices found" description="Try adjusting filters or create a new invoice." actionLabel="New invoice" actionHref="/dashboard/invoices/new" icon="doc" />
						</td>
					</tr>
				{:else}
					{#each data.invoices ?? [] as inv}
						{@const invWithPaid = inv as typeof inv & { total_paid?: number; remaining?: number }}
						<tr class="transition-[var(--transition)] hover:bg-[var(--brand-muted)]/30">
							<td class="px-4 py-3"><a href="/invoice/{inv.id}" class="font-medium text-[var(--text-primary)] hover:text-[var(--brand)]">{inv.id}</a></td>
							<td class="px-4 py-3 text-[var(--text-secondary)]">{inv.client_name ?? '—'}</td>
							<td class="px-4 py-3 text-center tabular-nums font-medium text-[var(--text-primary)]">{formatCurrency(inv.total_amount ?? 0)}</td>
							<td class="px-4 py-3 text-center text-sm text-[var(--text-secondary)]">
								{formatCurrency(invWithPaid.total_paid ?? 0)}
								{#if (invWithPaid.remaining ?? 0) < 0}
									/ <span class="tabular-nums text-amber-600">Excess: {formatCurrency(-(invWithPaid.remaining ?? 0))}</span>
								{:else}
									/ <span class="tabular-nums">{formatCurrency(invWithPaid.remaining ?? inv.total_amount ?? 0)}</span>
								{/if}
							</td>
							<td class="px-4 py-3"><StatusBadge status={inv.status ?? 'unpaid'} variant="invoice" /></td>
							<td class="px-4 py-3 text-[var(--text-secondary)]">{inv.date_created ? new Date(inv.date_created).toLocaleDateString() : '—'}</td>
							<td class="px-4 py-3">
								<ActionsPopover actions={actionsFor(inv)} />
							</td>
						</tr>
					{/each}
				{/if}
			</tbody>
		</table>
	</div>

	{#if data.totalPages > 1}
		<div class="flex flex-wrap items-center justify-between gap-4">
			<p class="text-sm text-[var(--text-muted)]">Page {data.page} of {data.totalPages} ({data.total} total)</p>
			<div class="flex gap-2">
				{#if data.page > 1}
					<a href="{buildUrl({})}&page={data.page - 1}" class="rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm font-medium text-[var(--text-primary)] shadow-[var(--shadow-sm)] transition-[var(--transition)] hover:bg-[var(--brand-muted)]">Previous</a>
				{/if}
				{#if data.page < data.totalPages}
					<a href="{buildUrl({})}&page={data.page + 1}" class="rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm font-medium text-[var(--text-primary)] shadow-[var(--shadow-sm)] transition-[var(--transition)] hover:bg-[var(--brand-muted)]">Next</a>
				{/if}
			</div>
		</div>
	{/if}
</div>

<ConfirmDialog
	open={confirmDelete.open}
	title="Delete invoice"
	message="Are you sure you want to delete this invoice? This cannot be undone."
	confirmLabel="Delete"
	danger
	onconfirm={() => doDelete(confirmDelete.id)}
	oncancel={() => (confirmDelete = { open: false, id: '' })}
/>
<ConfirmDialog
	open={confirmStatus.open}
	title="Mark as paid"
	message="Mark this invoice as paid? A payment record will be created for the remaining balance only."
	confirmLabel="Mark paid"
	onconfirm={() => doUpdateStatus(confirmStatus.id, confirmStatus.status)}
	oncancel={() => (confirmStatus = { open: false, id: '', status: '' })}
/>
