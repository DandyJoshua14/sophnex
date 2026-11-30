<script lang="ts">
	import DashboardCard from '$lib/components/DashboardCard.svelte';
	import StatusBadge from '$lib/components/StatusBadge.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import { formatCurrency } from '$lib/invoice/currency';
import type { InvoiceRecord } from '$lib/invoice/types';
import type { PaymentRecord } from '$lib/db/types';

	let { data } = $props();
	let recentInvoices = $derived((data.recentInvoices ?? []) as InvoiceRecord[]);
	let recentPayments = $derived((data.recentPayments ?? []) as PaymentRecord[]);
</script>

<svelte:head>
	<title>Dashboard – BizOne</title>
</svelte:head>

<div class="min-w-0 space-y-6 sm:space-y-8">
	<div class="min-w-0">
		<h1 class="text-xl font-bold tracking-tight text-[var(--text-primary)] sm:text-2xl">Overview</h1>
		<p class="mt-1 text-sm text-[var(--text-muted)]">Summary of your operations</p>
	</div>

	<div class="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4" data-tour="stat-cards">
		<div class="min-w-0">
			<DashboardCard title="Total Revenue" value={formatCurrency(data.revenue ?? 0)} subtitle="Paid invoices" href="/dashboard/payments" />
		</div>
		<div class="min-w-0">
			<DashboardCard title="Outstanding" value={formatCurrency(data.outstanding ?? 0)} subtitle="Unpaid balance" href="/dashboard/payments" />
		</div>
		<div class="min-w-0">
			<DashboardCard title="Active Projects" value={data.activeProjects ?? 0} href="/dashboard/projects" />
		</div>
		<div class="min-w-0">
			<DashboardCard title="Staff" value={data.staffCount ?? 0} href="/dashboard/staff" />
		</div>
	</div>

	<div class="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-2">
		<div
			class="min-w-0 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] shadow-[var(--shadow)]"
			style="box-shadow: var(--shadow);"
		>
			<div
				class="border-b border-[var(--border)] px-4 py-3 sm:px-5 sm:py-4"
				style="background: linear-gradient(90deg, var(--brand-muted) 0%, transparent 100%);"
			>
				<h2 class="text-base font-semibold text-[var(--text-primary)] sm:text-lg">Recent Invoices</h2>
			</div>
			<div class="min-w-0 p-4 sm:p-5">
				{#if recentInvoices.length === 0}
					<EmptyState title="No invoices yet" description="Create your first invoice from the Invoices section." actionLabel="New invoice" actionHref="/dashboard/invoices/new" icon="doc" />
				{:else}
					<ul class="divide-y divide-[var(--border)]">
						{#each recentInvoices as inv}
							<li class="flex min-w-0 items-center justify-between gap-2 py-3 first:pt-0 last:pb-0">
								<div class="min-w-0 flex-1 truncate">
									<a href="/invoice/{inv.id}" class="font-medium text-[var(--text-primary)] hover:text-[var(--brand)]">{inv.id}</a>
									<p class="truncate text-xs text-[var(--text-muted)]">{inv.client_name ?? '—'}</p>
								</div>
								<div class="flex shrink-0 items-center gap-2">
									<span class="text-sm font-semibold tabular-nums text-[var(--text-primary)] sm:text-base">{formatCurrency(inv.total_amount ?? 0)}</span>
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
			class="min-w-0 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] shadow-[var(--shadow)]"
			style="box-shadow: var(--shadow);"
		>
			<div
				class="border-b border-[var(--border)] px-4 py-3 sm:px-5 sm:py-4"
				style="background: linear-gradient(90deg, var(--brand-muted) 0%, transparent 100%);"
			>
				<h2 class="text-base font-semibold text-[var(--text-primary)] sm:text-lg">Recent Payments</h2>
			</div>
			<div class="min-w-0 p-4 sm:p-5">
				{#if recentPayments.length === 0}
					<EmptyState title="No payments yet" description="Payments will appear here when recorded." actionLabel="Add payment" actionHref="/dashboard/payments" icon="payment" />
				{:else}
					<ul class="divide-y divide-[var(--border)]">
						{#each recentPayments as pay}
							<li class="flex min-w-0 items-center justify-between gap-2 py-3 first:pt-0 last:pb-0">
								<div class="min-w-0 flex-1 truncate">
									{#if pay.invoice_id}
										<a href="/invoice/{pay.invoice_id}" class="font-medium text-[var(--text-primary)] hover:text-[var(--brand)]">{pay.invoice_id}</a>
									{:else}
										<span class="font-medium text-[var(--text-primary)]">General</span>
									{/if}
									<p class="truncate text-xs text-[var(--text-muted)]">{pay.payment_method ?? '—'} · {pay.payment_date ? new Date(pay.payment_date).toLocaleDateString() : '—'}</p>
								</div>
								<span class="shrink-0 font-semibold tabular-nums text-emerald-700">{formatCurrency(pay.amount ?? 0)}</span>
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
