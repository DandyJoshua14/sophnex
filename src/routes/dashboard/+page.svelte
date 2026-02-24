<script lang="ts">
	import DashboardCard from '$lib/components/DashboardCard.svelte';
	import StatusBadge from '$lib/components/StatusBadge.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import { formatCurrency } from '$lib/invoice/currency';

	let { data } = $props();
</script>

<svelte:head>
	<title>Dashboard – Sophnex Solutions</title>
</svelte:head>

<div class="space-y-8">
	<div>
		<h1 class="text-2xl font-bold tracking-tight text-[var(--text-primary)]">Overview</h1>
		<p class="mt-1 text-sm text-[var(--text-muted)]">Summary of your operations</p>
	</div>

	<div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
		<DashboardCard title="Total Revenue" value={formatCurrency(data.revenue ?? 0)} subtitle="Paid invoices" href="/dashboard/payments" />
		<DashboardCard title="Outstanding" value={formatCurrency(data.outstanding ?? 0)} subtitle="Unpaid balance" href="/dashboard/payments" />
		<DashboardCard title="Active Projects" value={data.activeProjects ?? 0} href="/dashboard/projects" />
		<DashboardCard title="Staff" value={data.staffCount ?? 0} href="/dashboard/staff" />
	</div>

	<div class="grid gap-6 lg:grid-cols-2">
		<div
			class="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] shadow-[var(--shadow)]"
			style="box-shadow: var(--shadow);"
		>
			<div
				class="border-b border-[var(--border)] px-5 py-4"
				style="background: linear-gradient(90deg, var(--brand-muted) 0%, transparent 100%);"
			>
				<h2 class="text-lg font-semibold text-[var(--text-primary)]">Recent Invoices</h2>
			</div>
			<div class="p-5">
				{#if (data.recentInvoices?.length ?? 0) === 0}
					<EmptyState title="No invoices yet" description="Create your first invoice from the Invoices section." actionLabel="New invoice" actionHref="/dashboard/invoices/new" icon="doc" />
				{:else}
					<ul class="divide-y divide-[var(--border)]">
						{#each (data.recentInvoices ?? []) as inv}
							<li class="flex items-center justify-between py-3 first:pt-0 last:pb-0">
								<div>
									<a href="/invoice/{inv.id}" class="font-medium text-[var(--text-primary)] hover:text-[var(--brand)]">{inv.id}</a>
									<p class="text-xs text-[var(--text-muted)]">{inv.client_name ?? '—'}</p>
								</div>
								<div class="flex items-center gap-2">
									<span class="font-semibold text-[var(--text-primary)]">{formatCurrency(inv.total_amount ?? 0)}</span>
									<StatusBadge status={inv.status ?? 'unpaid'} variant="invoice" />
								</div>
							</li>
						{/each}
					</ul>
				{/if}
				<a href="/dashboard/invoices" class="mt-4 inline-flex items-center text-sm font-medium text-[var(--brand)] hover:underline">
					View all
					<svg class="ml-1 h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" /></svg>
				</a>
			</div>
		</div>

		<div
			class="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] shadow-[var(--shadow)]"
			style="box-shadow: var(--shadow);"
		>
			<div
				class="border-b border-[var(--border)] px-5 py-4"
				style="background: linear-gradient(90deg, var(--brand-muted) 0%, transparent 100%);"
			>
				<h2 class="text-lg font-semibold text-[var(--text-primary)]">Recent Payments</h2>
			</div>
			<div class="p-5">
				{#if (data.recentPayments?.length ?? 0) === 0}
					<EmptyState title="No payments yet" description="Payments will appear here when recorded." actionLabel="Add payment" actionHref="/dashboard/payments" icon="payment" />
				{:else}
					<ul class="divide-y divide-[var(--border)]">
						{#each (data.recentPayments ?? []) as pay}
							<li class="flex items-center justify-between py-3 first:pt-0 last:pb-0">
								<div>
									<a href="/invoice/{pay.invoice_id}" class="font-medium text-[var(--text-primary)] hover:text-[var(--brand)]">{pay.invoice_id}</a>
									<p class="text-xs text-[var(--text-muted)]">{pay.payment_method ?? '—'} · {pay.payment_date ? new Date(pay.payment_date).toLocaleDateString() : '—'}</p>
								</div>
								<span class="font-semibold text-emerald-700">{formatCurrency(pay.amount ?? 0)}</span>
							</li>
						{/each}
					</ul>
				{/if}
				<a href="/dashboard/payments" class="mt-4 inline-flex items-center text-sm font-medium text-[var(--brand)] hover:underline">
					View all
					<svg class="ml-1 h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" /></svg>
				</a>
			</div>
		</div>
	</div>
</div>
