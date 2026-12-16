<script lang="ts">
	import InvoiceTable from './InvoiceTable.svelte';
	import { formatCurrency } from '$lib/invoice/currency';
	import type { InvoiceDetails, InvoiceStatus } from '$lib/invoice/types';

	interface Props {
		/** Full invoice details (client, items, discount, tax, subtotal, total, invoice_date) */
		details: InvoiceDetails;
		/** Invoice ID for display (e.g. INV-240226-01) */
		invoiceId?: string;
		/** Status for badge: unpaid, draft, sent, paid */
		status?: InvoiceStatus;
		/** Hide print-only elements on screen (e.g. for form view) */
		showPrintActions?: boolean;
		/** Show the Edit invoice button (only with an active session) */
		canEdit?: boolean;
		/** Total amount paid so far (from payments) */
		totalPaid?: number;
		/** Organisation display name (defaults to BizOne branding) */
		orgName?: string | null;
		/** Organisation logo URL (shown when set) */
		orgLogoUrl?: string | null;
		/** Bank account shown for payment (virtual terminal DAN or org bank details) */
		bankName?: string | null;
		bankAccountNumber?: string | null;
		bankAccountName?: string | null;
	}

	let {
		details,
		invoiceId = '',
		status,
		showPrintActions = false,
		canEdit = false,
		totalPaid,
		orgName = null,
		orgLogoUrl = null,
		bankName = null,
		bankAccountNumber = null,
		bankAccountName = null
	}: Props = $props();
	const remaining = $derived(
		typeof totalPaid === 'number' ? Math.round((details.total - totalPaid) * 100) / 100 : null
	);
	const excess = $derived(
		typeof remaining === 'number' && remaining < 0 ? Math.round(-remaining * 100) / 100 : 0
	);

	const statusLabel = $derived(
		status === 'paid'
			? 'Paid'
			: status === 'sent'
				? 'Pending'
				: status === 'unpaid' || status === 'draft'
					? 'Unpaid'
					: ''
	);
	const statusClass = $derived(
		status === 'paid'
			? 'bg-emerald-100 text-emerald-800'
			: status === 'sent' || status === 'unpaid'
				? 'bg-amber-100 text-amber-800'
				: 'bg-slate-200 text-slate-700'
	);
</script>

<article
	class="invoice-document mx-auto max-w-4xl rounded-xl border border-slate-200 bg-white p-6 shadow-sm md:p-10 print:shadow-none"
>
	<!-- Header: logo -->
	<header
		class="mb-8 flex flex-col gap-6 border-b border-slate-200 pb-6 sm:flex-row sm:items-start sm:justify-between"
	>
		<div class="flex items-center gap-3">
			{#if orgLogoUrl}
				<img
					src={orgLogoUrl}
					alt={orgName ?? 'Organisation logo'}
					class="h-12 w-12 rounded-lg object-contain"
				/>
			{/if}
			<span class="text-2xl font-extrabold tracking-tight text-slate-900">
				{#if orgName}{orgName}{:else}Biz<span class="text-indigo-600">One</span>{/if}
			</span>
			<span class="text-sm font-medium text-slate-600">Invoice</span>
		</div>
		{#if invoiceId || status}
			<div class="flex flex-wrap items-center gap-3 sm:flex-col sm:items-end">
				{#if invoiceId}
					<p class="text-sm font-medium text-slate-600">
						Invoice ID: <span class="text-slate-900">{invoiceId}</span>
					</p>
				{/if}
				{#if status && statusLabel}
					<span class="inline-flex rounded-full px-3 py-1 text-xs font-semibold {statusClass}">
						{statusLabel}
					</span>
				{/if}
			</div>
		{/if}
	</header>

	<!-- Bank / account details (virtual terminal DAN, else org bank, else hidden) -->
	{#if bankAccountNumber}
		<section class="mb-8 rounded-lg bg-slate-50 p-4">
			<h2 class="mb-2 text-xs font-semibold tracking-wider text-slate-500 uppercase">
				Account details
			</h2>
			<dl class="grid gap-1 text-sm sm:grid-cols-2">
				<div>
					<dt class="text-slate-500">Account Number</dt>
					<dd class="font-medium text-slate-900">{bankAccountNumber}</dd>
				</div>
				{#if bankName}
					<div>
						<dt class="text-slate-500">Bank</dt>
						<dd class="font-medium text-slate-900">{bankName}</dd>
					</div>
				{/if}
				{#if bankAccountName}
					<div>
						<dt class="text-slate-500">Account Name</dt>
						<dd class="font-medium text-slate-900">{bankAccountName}</dd>
					</div>
				{/if}
			</dl>
		</section>
	{/if}

	<!-- Client + invoice date -->
	<div class="mb-8 grid gap-8 sm:grid-cols-2">
		<section>
			<h2 class="mb-2 text-xs font-semibold tracking-wider text-slate-500 uppercase">Bill to</h2>
			<p class="font-medium text-slate-900">{details.client.name}</p>
			{#if details.client.email}
				<p class="text-sm text-slate-600">{details.client.email}</p>
			{/if}
			{#if details.client.address}
				<p class="mt-1 text-sm whitespace-pre-line text-slate-600">{details.client.address}</p>
			{/if}
		</section>
		<section class="text-sm">
			<dl class="space-y-1">
				{#if details.invoice_date}
					<div>
						<dt class="text-slate-500">Invoice date</dt>
						<dd class="font-medium text-slate-900">
							{new Date(details.invoice_date).toLocaleDateString('en-GB', {
								day: 'numeric',
								month: 'short',
								year: 'numeric'
							})}
						</dd>
					</div>
				{/if}
			</dl>
		</section>
	</div>

	<!-- Line items -->
	<section class="mb-8">
		<h2 class="mb-3 text-xs font-semibold tracking-wider text-slate-500 uppercase">Items</h2>
		<InvoiceTable items={details.items} readonly={true} />
	</section>

	<!-- Summary -->
	<section class="flex justify-end">
		<dl class="w-full max-w-xs space-y-2 text-sm">
			<div class="flex justify-between">
				<dt class="text-slate-600">Subtotal</dt>
				<dd class="font-medium text-slate-900 tabular-nums">{formatCurrency(details.subtotal)}</dd>
			</div>
			{#if details.discount.value > 0}
				<div class="flex justify-between">
					<dt class="text-slate-600">
						Discount
						{#if details.discount.type === 'percentage'}
							({details.discount.value}%)
						{/if}
					</dt>
					<dd class="text-slate-700 tabular-nums">
						−
						{formatCurrency(
							details.discount.type === 'percentage'
								? (details.subtotal * details.discount.value) / 100
								: details.discount.value
						)}
					</dd>
				</div>
			{/if}
			{#if details.tax.percentage > 0}
				<div class="flex justify-between">
					<dt class="text-slate-600">Tax ({details.tax.percentage}%)</dt>
					<dd class="text-slate-700 tabular-nums">
						{formatCurrency(
							((details.subtotal -
								(details.discount.type === 'percentage'
									? (details.subtotal * details.discount.value) / 100
									: details.discount.value)) *
								details.tax.percentage) /
								100
						)}
					</dd>
				</div>
			{/if}
			<div class="flex justify-between border-t border-slate-200 pt-3 text-base font-semibold">
				<dt class="text-slate-800">Total</dt>
				<dd class="text-slate-900 tabular-nums">{formatCurrency(details.total)}</dd>
			</div>
			{#if typeof totalPaid === 'number'}
				<div class="flex justify-between text-sm">
					<dt class="text-slate-600">Amount paid</dt>
					<dd class="text-slate-700 tabular-nums">{formatCurrency(totalPaid)}</dd>
				</div>
				<div class="flex justify-between text-sm font-medium">
					<dt class="text-slate-700">Balance due</dt>
					<dd class="text-slate-900 tabular-nums">
						{formatCurrency(remaining != null && remaining > 0 ? remaining : 0)}
					</dd>
				</div>
				{#if excess > 0}
					<div class="flex justify-between text-sm font-medium text-amber-700">
						<dt>Excess</dt>
						<dd class="tabular-nums">{formatCurrency(excess)}</dd>
					</div>
				{/if}
			{/if}
		</dl>
	</section>

	{#if showPrintActions}
		<div class="mt-8 flex flex-wrap gap-3 print:hidden">
			<button
				type="button"
				onclick={() => window.print()}
				class="rounded-lg bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 focus:ring-2 focus:ring-slate-500 focus:ring-offset-2 focus:outline-none"
			>
				Print / Save as PDF
			</button>
			{#if invoiceId && canEdit}
				<a
					href="/invoice/{invoiceId}/edit"
					class="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
				>
					Edit invoice
				</a>
			{/if}
		</div>
	{/if}
</article>
