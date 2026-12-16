<script lang="ts">
	import { page } from '$app/stores';
	import Modal from '$lib/components/Modal.svelte';
	import EmptyState from '$lib/components/EmptyState.svelte';
	import { formatCurrency } from '$lib/invoice/currency';
	import { toast } from '$lib/stores/toast';

	let { data } = $props();

	let addModalOpen = $state(false);
	let addPaymentType = $state<'invoice' | 'general'>('invoice');
	let addAmount = $state('');
	let addInvoiceId = $state('');
	let addMethod = $state('Bank Transfer');
	let addNotes = $state('');
	let addSubmitting = $state(false);
	let addError = $state('');
	let invoiceSuggestions = $state<
		{ id: string; client_name: string; total_amount: number; remaining: number }[]
	>([]);
	let invoiceSuggestionsOpen = $state(false);
	let invoiceSearchQuery = $state('');
	let invoiceSearchDebounce = $state<ReturnType<typeof setTimeout> | null>(null);

	// Terminal picker: shop first, then only that shop's terminals.
	let payShops = $state<{ id: string; name: string }[]>([]);
	let payTerminals = $state<
		{ id: string; label: string; branch_id: string | null; kind?: string | null }[]
	>([]);
	let payShopId = $state('');
	let payTerminalId = $state('');
	let payTerminalsNote = $state('');
	// Cash never needs a terminal; other methods require one when the shop
	// has any available. The shop itself is always required.
	const isCashMethod = $derived(addMethod === 'Cash');
	const terminalRequired = $derived(!isCashMethod && payTerminals.length > 0);

	async function loadPayTerminals(branchId: string) {
		payTerminals = [];
		payTerminalId = '';
		payTerminalsNote = '';
		try {
			const url = branchId
				? `/api/terminals/visible?branch_id=${encodeURIComponent(branchId)}`
				: '/api/terminals/visible';
			const res = await fetch(url);
			const body = await res.json();
			if (!res.ok) throw new Error(body.error || 'Failed to load terminals.');
			payShops = body.shops ?? payShops;
			payTerminals = body.terminals ?? [];
			if (payTerminals.length === 1) payTerminalId = payTerminals[0].id;
			if (payTerminals.length === 0) {
				payTerminalsNote = branchId
					? 'No active terminals assigned to this shop yet.'
					: 'No terminals visible to you — ask your manager to assign your shop.';
			}
		} catch (e) {
			payTerminalsNote = e instanceof Error ? e.message : 'Could not load terminals.';
		}
	}

	function openAddPayment() {
		addModalOpen = true;
		payShopId = '';
		payTerminalId = '';
		payTerminalsNote = '';
		void loadPayTerminals('');
	}

	function buildUrl(params: Record<string, string>) {
		const u = new URL($page.url);
		Object.entries(params).forEach(([k, v]) => {
			if (v) u.searchParams.set(k, v);
			else u.searchParams.delete(k);
		});
		if (!('page' in params)) u.searchParams.delete('page');
		return u.pathname + u.search;
	}

	async function fetchInvoiceSuggestions(q: string) {
		if (!q.trim()) {
			invoiceSuggestions = [];
			return;
		}
		try {
			const res = await fetch(`/dashboard/payments/invoices?q=${encodeURIComponent(q.trim())}`);
			const j = await res.json();
			invoiceSuggestions = j.invoices ?? [];
			invoiceSuggestionsOpen = true;
		} catch {
			invoiceSuggestions = [];
		}
	}

	function onInvoiceInput() {
		addError = '';
		if (invoiceSearchDebounce) clearTimeout(invoiceSearchDebounce);
		invoiceSearchDebounce = setTimeout(() => fetchInvoiceSuggestions(invoiceSearchQuery), 250);
	}

	function selectInvoice(inv: { id: string; client_name: string; remaining: number }) {
		addInvoiceId = inv.id;
		invoiceSearchQuery = `${inv.id} – ${inv.client_name}`;
		invoiceSuggestionsOpen = false;
		invoiceSuggestions = [];
		if (inv.remaining > 0) addAmount = String(inv.remaining);
		addError = '';
	}

	async function submitPayment() {
		addError = '';
		const amount = parseFloat(addAmount);
		if (isNaN(amount) || amount <= 0) {
			addError = 'Enter a valid amount greater than zero.';
			return;
		}
		if (!payShopId) {
			addError = 'Select a shop for this payment.';
			return;
		}
		if (terminalRequired && !payTerminalId) {
			addError = 'Select a terminal for this payment, or choose Cash.';
			return;
		}
		if (addPaymentType === 'invoice') {
			const invId = addInvoiceId.trim() || (invoiceSearchQuery.trim().split(' – ')[0] ?? '').trim();
			if (!invId) {
				addError = 'Select or enter an invoice for invoice payments.';
				return;
			}
		}
		addSubmitting = true;
		try {
			const payload: {
				payment_type: 'invoice' | 'general';
				invoice_id?: string;
				amount: number;
				payment_method?: string;
				notes?: string;
				terminal_id?: string;
				branch_id?: string;
			} = {
				payment_type: addPaymentType,
				amount,
				payment_method: addMethod || undefined,
				notes: addNotes || undefined,
				terminal_id: payTerminalId || undefined,
				branch_id: payShopId || undefined
			};
			if (addPaymentType === 'invoice') {
				payload.invoice_id =
					addInvoiceId.trim() || (invoiceSearchQuery.trim().split(' – ')[0] ?? '').trim();
			}
			const res = await fetch('/dashboard/payments/add', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify(payload)
			});
			const j = await res.json().catch(() => ({}));
			if (res.ok) {
				toast.success('Payment added');
				addModalOpen = false;
				addAmount = addInvoiceId = addNotes = invoiceSearchQuery = '';
				addMethod = 'Bank Transfer';
				addPaymentType = 'invoice';
				payShopId = '';
				payTerminalId = '';
				payTerminals = [];
				payTerminalsNote = '';
				invoiceSuggestions = [];
				await import('$app/navigation').then(({ invalidateAll }) => invalidateAll());
			} else {
				addError = j.error ?? 'Failed to add payment';
				toast.error(addError);
			}
		} finally {
			addSubmitting = false;
		}
	}
</script>

<svelte:head>
	<title>Payments – Dashboard</title>
</svelte:head>

<div class="min-w-0 space-y-6">
	<div
		class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
		data-tour="page-intro"
	>
		<div class="min-w-0">
			<h1 class="text-xl font-bold tracking-tight text-[var(--text-primary)] sm:text-2xl">
				Payments
			</h1>
			<p class="mt-0.5 text-sm text-[var(--text-muted)]">Track and record payments</p>
		</div>
		<button
			type="button"
			data-tour="primary-action"
			onclick={openAddPayment}
			class="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-[var(--shadow)] transition-[var(--transition)] hover:opacity-95"
			style="background: linear-gradient(135deg, var(--brand) 0%, var(--brand-light) 100%);"
		>
			Add payment
		</button>
	</div>

	<form
		method="get"
		action="/dashboard/payments"
		data-tour="filters"
		class="flex min-w-0 flex-wrap items-center gap-2"
	>
		<input
			type="text"
			name="q"
			value={data.search ?? ''}
			placeholder="Search by invoice or client"
			class="min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm shadow-[var(--shadow-sm)] sm:min-w-[180px] sm:flex-initial"
		/>
		<input
			type="date"
			name="from"
			value={data.from ?? ''}
			class="min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm shadow-[var(--shadow-sm)] sm:flex-initial"
		/>
		<input
			type="date"
			name="to"
			value={data.to ?? ''}
			class="min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm shadow-[var(--shadow-sm)] sm:flex-initial"
		/>
		<select
			name="method"
			class="min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm shadow-[var(--shadow-sm)] sm:flex-initial"
		>
			<option value="">All methods</option>
			<option value="Bank Transfer" selected={data.method === 'Bank Transfer'}>Bank Transfer</option
			>
			<option value="Cash" selected={data.method === 'Cash'}>Cash</option>
			<option value="Card" selected={data.method === 'Card'}>Card</option>
			<option value="Marked paid" selected={data.method === 'Marked paid'}>Marked paid</option>
		</select>
		<button
			type="submit"
			class="min-h-[44px] flex-1 rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm font-medium shadow-[var(--shadow-sm)] hover:bg-[var(--brand-muted)] sm:flex-initial"
			>Filter</button
		>
	</form>

	<div
		class="min-w-0 overflow-x-auto rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] shadow-[var(--shadow)]"
		style="-webkit-overflow-scrolling: touch;"
	>
		<table class="min-w-[600px] divide-y divide-[var(--border)] text-left text-sm">
			<thead>
				<tr style="background: linear-gradient(90deg, var(--brand-muted) 0%, transparent 100%);">
					<th class="px-3 py-3 font-semibold text-[var(--text-primary)] sm:px-4 sm:py-3.5">Date</th>
					<th class="px-3 py-3 font-semibold text-[var(--text-primary)] sm:px-4 sm:py-3.5"
						>Name / Invoice</th
					>
					<th
						class="px-3 py-3 text-right font-semibold text-[var(--text-primary)] sm:px-4 sm:py-3.5"
						>Amount</th
					>
					<th class="px-3 py-3 font-semibold text-[var(--text-primary)] sm:px-4 sm:py-3.5"
						>Method</th
					>
					<th class="px-3 py-3 font-semibold text-[var(--text-primary)] sm:px-4 sm:py-3.5">Notes</th
					>
				</tr>
			</thead>
			<tbody class="divide-y divide-[var(--border)] bg-white">
				{#if (data.payments?.length ?? 0) === 0}
					<tr>
						<td colspan={5} class="p-0">
							<EmptyState
								title="No payments found"
								description="Use the Add payment button above to record a payment, or adjust your filters."
								icon="payment"
							/>
						</td>
					</tr>
				{:else}
					{#each data.payments ?? [] as pay}
						<tr class="transition-[var(--transition)] hover:bg-[var(--brand-muted)]/30">
							<td class="px-3 py-3 text-[var(--text-secondary)] sm:px-4"
								>{pay.payment_date ? new Date(pay.payment_date).toLocaleDateString() : '—'}</td
							>
							<td class="px-3 py-3 sm:px-4">
								<div class="font-medium text-[var(--text-primary)]">
									{(pay as { invoice_client_name?: string }).invoice_client_name ?? '—'}
								</div>
								{#if pay.invoice_id}
									<a
										href="/invoice/{pay.invoice_id}"
										class="text-sm text-[var(--brand)] hover:underline">{pay.invoice_id}</a
									>
								{:else}
									<span class="text-sm text-[var(--text-muted)]">—</span>
								{/if}
							</td>
							<td class="px-3 py-3 text-right font-semibold text-emerald-700 tabular-nums sm:px-4"
								>{formatCurrency(pay.amount ?? 0)}</td
							>
							<td class="px-3 py-3 text-[var(--text-secondary)] sm:px-4"
								>{pay.payment_method ?? '—'}</td
							>
							<td class="px-3 py-3 text-[var(--text-muted)] sm:px-4">{pay.notes ?? '—'}</td>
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
						href="{buildUrl({
							q: data.search ?? '',
							from: data.from ?? '',
							to: data.to ?? '',
							method: data.method ?? ''
						})}&page={data.page - 1}"
						class="min-h-[44px] min-w-[44px] rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm font-medium shadow-[var(--shadow-sm)] hover:bg-[var(--brand-muted)]"
						>Previous</a
					>
				{/if}
				{#if data.page < data.totalPages}
					<a
						href="{buildUrl({
							q: data.search ?? '',
							from: data.from ?? '',
							to: data.to ?? '',
							method: data.method ?? ''
						})}&page={data.page + 1}"
						class="min-h-[44px] min-w-[44px] rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-sm font-medium shadow-[var(--shadow-sm)] hover:bg-[var(--brand-muted)]"
						>Next</a
					>
				{/if}
			</div>
		</div>
	{/if}
</div>

<Modal
	open={addModalOpen}
	title="Add payment"
	onclose={() => {
		addModalOpen = false;
		addError = '';
		invoiceSuggestionsOpen = false;
	}}
>
	<form
		onsubmit={(e) => {
			e.preventDefault();
			submitPayment();
		}}
		class="space-y-4"
	>
		{#if addError}
			<div
				class="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
				role="alert"
			>
				{addError}
			</div>
		{/if}
		<fieldset>
			<legend class="mb-2 block text-sm font-medium text-[var(--text-secondary)]"
				>Payment type</legend
			>
			<div class="flex gap-4">
				<label class="flex cursor-pointer items-center gap-2">
					<input
						type="radio"
						name="add-payment-type"
						value="invoice"
						bind:group={addPaymentType}
						class="rounded border-[var(--border)]"
					/>
					<span class="text-sm text-[var(--text-primary)]">Invoice payment</span>
				</label>
				<label class="flex cursor-pointer items-center gap-2">
					<input
						type="radio"
						name="add-payment-type"
						value="general"
						bind:group={addPaymentType}
						class="rounded border-[var(--border)]"
					/>
					<span class="text-sm text-[var(--text-primary)]">General payment</span>
				</label>
			</div>
		</fieldset>
		{#if addPaymentType === 'invoice'}
			<div class="relative">
				<label
					for="add-invoice-search"
					class="mb-1 block text-sm font-medium text-[var(--text-secondary)]"
					>Invoice (type to search by ID or client name)</label
				>
				<input
					id="add-invoice-search"
					type="text"
					bind:value={invoiceSearchQuery}
					oninput={onInvoiceInput}
					onfocus={() => invoiceSuggestions.length > 0 && (invoiceSuggestionsOpen = true)}
					placeholder="e.g. INV-240226-01 or client name"
					class="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-sm shadow-[var(--shadow-sm)]"
					autocomplete="off"
				/>
				{#if invoiceSuggestionsOpen && invoiceSuggestions.length > 0}
					<ul
						class="absolute z-10 mt-1 max-h-48 w-full overflow-auto rounded-xl border border-[var(--border)] bg-white py-1 shadow-lg"
						role="listbox"
					>
						{#each invoiceSuggestions as inv}
							<li>
								<button
									type="button"
									role="option"
									aria-selected="false"
									onclick={() => selectInvoice(inv)}
									class="w-full px-3 py-2 text-left text-sm hover:bg-[var(--brand-muted)]"
								>
									<span class="font-medium text-[var(--text-primary)]">{inv.id}</span>
									<span class="text-[var(--text-muted)]"> – {inv.client_name}</span>
									<span class="block text-xs text-[var(--text-muted)]"
										>Remaining: {formatCurrency(inv.remaining)}</span
									>
								</button>
							</li>
						{/each}
					</ul>
				{/if}
			</div>
		{/if}
		<div>
			<label for="add-amount" class="mb-1 block text-sm font-medium text-[var(--text-secondary)]"
				>Amount</label
			>
			<input
				id="add-amount"
				type="number"
				step="0.01"
				min="0"
				bind:value={addAmount}
				class="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-sm shadow-[var(--shadow-sm)]"
				required
			/>
		</div>
		<div>
			<label for="add-method" class="mb-1 block text-sm font-medium text-[var(--text-secondary)]"
				>Payment method</label
			>
			<select
				id="add-method"
				bind:value={addMethod}
				class="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-sm shadow-[var(--shadow-sm)]"
			>
				<option value="Bank Transfer">Bank Transfer</option>
				<option value="Cash">Cash</option>
				<option value="Card">Card</option>
				<option value="Other">Other</option>
			</select>
		</div>
		<div class="grid gap-4 sm:grid-cols-2">
			<div>
				<label for="add-shop" class="mb-1 block text-sm font-medium text-[var(--text-secondary)]"
					>Shop</label
				>
				<select
					id="add-shop"
					required
					bind:value={payShopId}
					onchange={() => loadPayTerminals(payShopId)}
					class="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-sm shadow-[var(--shadow-sm)]"
				>
					<option value="" disabled>Select a shop</option>
					{#each payShops as s (s.id)}
						<option value={s.id}>{s.name}</option>
					{/each}
				</select>
			</div>
			<div>
				<label
					for="add-terminal"
					class="mb-1 block text-sm font-medium text-[var(--text-secondary)]"
					>Terminal {isCashMethod
						? '(optional for cash)'
						: terminalRequired
							? '(required)'
							: '(optional — none available)'}</label
				>
				<select
					id="add-terminal"
					bind:value={payTerminalId}
					class="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-sm shadow-[var(--shadow-sm)]"
				>
					<option value="">No specific terminal</option>
					{#each payTerminals as t (t.id)}
						<option value={t.id}>{t.label} · {t.kind === 'virtual' ? 'Virtual' : 'Physical'}</option
						>
					{/each}
				</select>
			</div>
		</div>
		{#if payTerminalsNote}
			<p class="text-xs text-[var(--text-muted)]">{payTerminalsNote}</p>
		{/if}
		<div>
			<label for="add-notes" class="mb-1 block text-sm font-medium text-[var(--text-secondary)]"
				>Notes</label
			>
			<textarea
				id="add-notes"
				bind:value={addNotes}
				rows="2"
				class="w-full rounded-xl border border-[var(--border)] px-3 py-2 text-sm shadow-[var(--shadow-sm)]"
			></textarea>
		</div>
		<div class="flex justify-end gap-2">
			<button
				type="button"
				onclick={() => (addModalOpen = false)}
				class="rounded-xl border border-[var(--border)] px-4 py-2 text-sm font-medium hover:bg-[var(--brand-muted)]"
				>Cancel</button
			>
			<button
				type="submit"
				disabled={addSubmitting || !payShopId || (terminalRequired && !payTerminalId)}
				class="rounded-xl px-4 py-2 text-sm font-semibold text-white shadow-[var(--shadow)] disabled:opacity-60"
				style="background: linear-gradient(135deg, var(--brand) 0%, var(--brand-light) 100%);"
				>{addSubmitting ? 'Saving…' : 'Add payment'}</button
			>
		</div>
	</form>
</Modal>
