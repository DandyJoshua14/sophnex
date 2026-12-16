<script lang="ts">
	import { formatCurrency } from '$lib/invoice/currency';
	import type {
		InvoiceDetails,
		InvoiceDiscount,
		InvoiceLineItem,
		InvoiceLineItemInput,
		InvoiceTax
	} from '$lib/invoice/types';

	interface Props {
		/** Pre-fill for edit mode */
		initial?: InvoiceDetails | null;
		/** Invoice ID when editing (read-only display) */
		invoiceId?: string;
		/** Form action URL for submit (e.g. ?/create or ?/update) */
		action?: string;
		/** Optional submit button label */
		submitLabel?: string;
		/** Override cancel link (e.g. /dashboard/invoices) */
		cancelHref?: string;
		/** Org virtual terminals whose Paystack account number can be shown on the invoice */
		virtualTerminals?: { id: string; label: string }[];
		/** Currently assigned virtual terminal (edit mode) */
		initialVirtualTerminalId?: string | null;
	}

	let {
		initial = null,
		invoiceId = '',
		action = '',
		submitLabel = 'Save invoice',
		cancelHref,
		virtualTerminals = [],
		initialVirtualTerminalId = null
	}: Props = $props();

	// Capture initial once for $state initializers (Svelte 5: use closure to read prop)
	const init = (() => initial ?? null)();
	const initClient = init?.client;
	const initItems = init?.items;
	const initDiscount = init?.discount;
	const initTax = init?.tax;

	// Form state
	let clientName = $state(initClient?.name ?? '');
	let clientEmail = $state(initClient?.email ?? '');
	let clientAddress = $state(initClient?.address ?? '');
	let invoiceDate = $state(
		init?.invoice_date
			? new Date(init.invoice_date).toISOString().slice(0, 10)
			: new Date().toISOString().slice(0, 10)
	);
	let items = $state<InvoiceLineItemInput[]>(
		initItems?.length
			? initItems.map((i) => ({
					description: i.description,
					quantity: i.quantity,
					unit_price: i.unit_price
				}))
			: [{ description: '', quantity: 1, unit_price: 0 }]
	);
	let discountType = $state<'percentage' | 'fixed'>(initDiscount?.type ?? 'percentage');
	let discountValue = $state(initDiscount?.value ?? 0);
	let taxPercentage = $state(initTax?.percentage ?? 0);
	const initVirtualTerminalId = initialVirtualTerminalId ?? '';
	let virtualTerminalId = $state(initVirtualTerminalId);

	// Derived: line items with subtotals
	const itemsWithSubtotal = $derived(
		items.map((i) => ({
			...i,
			subtotal: Math.round(i.quantity * i.unit_price * 100) / 100
		}))
	);

	const subtotal = $derived(
		Math.round(itemsWithSubtotal.reduce((sum, i) => sum + i.subtotal, 0) * 100) / 100
	);

	const discountAmount = $derived(
		discountType === 'percentage'
			? Math.round(((subtotal * discountValue) / 100) * 100) / 100
			: Math.min(discountValue, subtotal)
	);

	const afterDiscount = $derived(Math.round((subtotal - discountAmount) * 100) / 100);
	const taxAmount = $derived(Math.round(((afterDiscount * taxPercentage) / 100) * 100) / 100);
	const total = $derived(Math.round((afterDiscount + taxAmount) * 100) / 100);

	function addItem() {
		items = [...items, { description: '', quantity: 1, unit_price: 0 }];
	}

	function removeItem(index: number) {
		if (items.length <= 1) return;
		items = items.filter((_, i) => i !== index);
	}

	function buildDetails(): InvoiceDetails {
		const lineItems: InvoiceLineItem[] = itemsWithSubtotal.map((i) => ({
			description: i.description,
			quantity: i.quantity,
			unit_price: i.unit_price,
			subtotal: i.subtotal
		}));
		return {
			client: { name: clientName, email: clientEmail, address: clientAddress },
			items: lineItems,
			discount: { type: discountType, value: discountValue },
			tax: { percentage: taxPercentage },
			subtotal,
			total,
			invoice_date: new Date(invoiceDate).toISOString().slice(0, 10)
		};
	}

	// Hidden inputs for form submit (so we can use form action)
	// We'll use a single JSON input for details; the server will parse it.
	// Alternatively we could use formData in the action. Using JSON in a hidden field is simpler.
	let detailsJson = $derived(JSON.stringify(buildDetails()));
</script>

<form method="POST" {action} class="space-y-8">
	{#if invoiceId}
		<input type="hidden" name="id" value={invoiceId} />
	{/if}
	<input type="hidden" name="details" value={detailsJson} />

	<!-- Client -->
	<section class="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
		<h2 class="mb-4 text-lg font-semibold text-slate-900">Client details</h2>
		<div class="grid gap-4 sm:grid-cols-2">
			<div class="sm:col-span-2">
				<label for="clientName" class="mb-1 block text-sm font-medium text-slate-700">Name</label>
				<input
					id="clientName"
					type="text"
					name="client_name"
					bind:value={clientName}
					required
					class="w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 shadow-sm focus:border-slate-500 focus:ring-1 focus:ring-slate-500 focus:outline-none"
					placeholder="Client or company name"
				/>
			</div>
			<div>
				<label for="clientEmail" class="mb-1 block text-sm font-medium text-slate-700">Email</label>
				<input
					id="clientEmail"
					type="email"
					name="client_email"
					bind:value={clientEmail}
					class="w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 shadow-sm focus:border-slate-500 focus:ring-1 focus:ring-slate-500 focus:outline-none"
					placeholder="email@example.com"
				/>
			</div>
			<div>
				<label for="invoiceDate" class="mb-1 block text-sm font-medium text-slate-700"
					>Invoice date</label
				>
				<input
					id="invoiceDate"
					type="date"
					name="invoice_date"
					bind:value={invoiceDate}
					required
					class="w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 shadow-sm focus:border-slate-500 focus:ring-1 focus:ring-slate-500 focus:outline-none"
				/>
			</div>
			<div class="sm:col-span-2">
				<label for="clientAddress" class="mb-1 block text-sm font-medium text-slate-700"
					>Address</label
				>
				<textarea
					id="clientAddress"
					name="client_address"
					bind:value={clientAddress}
					rows="2"
					class="w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 shadow-sm focus:border-slate-500 focus:ring-1 focus:ring-slate-500 focus:outline-none"
					placeholder="Street, city, postal code"
				></textarea>
			</div>
		</div>
	</section>

	{#if virtualTerminals.length > 0}
		<!-- Payment account (virtual terminal) -->
		<section class="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
			<h2 class="mb-4 text-lg font-semibold text-slate-900">Payment account</h2>
			<label for="virtual_terminal_id" class="mb-1 block text-sm font-medium text-slate-700"
				>Virtual terminal (optional)</label
			>
			<select
				id="virtual_terminal_id"
				name="virtual_terminal_id"
				bind:value={virtualTerminalId}
				class="w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 focus:border-slate-500 focus:ring-1 focus:ring-slate-500 focus:outline-none"
			>
				<option value="">Organisation bank account</option>
				{#each virtualTerminals as t (t.id)}
					<option value={t.id}>{t.label}</option>
				{/each}
			</select>
			<p class="mt-1 text-xs text-slate-500">
				Choosing a virtual terminal shows its Paystack account number on the invoice instead of your
				organisation bank details.
			</p>
		</section>
	{/if}

	<!-- Line items -->
	<section class="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
		<div class="mb-4 flex items-center justify-between">
			<h2 class="text-lg font-semibold text-slate-900">Line items</h2>
			<button
				type="button"
				onclick={addItem}
				class="rounded-lg bg-slate-800 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-700"
			>
				Add item
			</button>
		</div>
		<div class="space-y-4">
			{#each items as item, i}
				<div class="flex flex-wrap items-end gap-3 rounded-lg border border-slate-200 p-3">
					<div class="min-w-0 flex-1">
						<label for="item-desc-{i}" class="mb-1 block text-xs font-medium text-slate-500"
							>Description</label
						>
						<input
							id="item-desc-{i}"
							type="text"
							bind:value={item.description}
							class="w-full rounded border border-slate-300 px-3 py-2 text-sm text-slate-900"
							placeholder="Item or service"
						/>
					</div>
					<div class="w-24">
						<label for="item-qty-{i}" class="mb-1 block text-xs font-medium text-slate-500"
							>Qty</label
						>
						<input
							id="item-qty-{i}"
							type="number"
							min="0"
							step="1"
							bind:value={item.quantity}
							class="w-full rounded border border-slate-300 px-3 py-2 text-sm text-slate-900"
						/>
					</div>
					<div class="w-32">
						<label for="item-price-{i}" class="mb-1 block text-xs font-medium text-slate-500"
							>Unit price</label
						>
						<input
							id="item-price-{i}"
							type="number"
							min="0"
							step="0.01"
							bind:value={item.unit_price}
							class="w-full rounded border border-slate-300 px-3 py-2 text-sm text-slate-900"
						/>
					</div>
					<div class="w-28 text-right text-sm font-medium text-slate-700">
						{formatCurrency(itemsWithSubtotal[i].subtotal)}
					</div>
					<button
						type="button"
						onclick={() => removeItem(i)}
						disabled={items.length <= 1}
						class="rounded p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-40"
						title="Remove item"
					>
						<svg
							class="h-5 w-5"
							fill="none"
							stroke="currentColor"
							viewBox="0 0 24 24"
							aria-hidden="true"
						>
							<path
								stroke-linecap="round"
								stroke-linejoin="round"
								stroke-width="2"
								d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
							/>
						</svg>
					</button>
				</div>
			{/each}
		</div>
	</section>

	<!-- Discount & tax -->
	<section class="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
		<h2 class="mb-4 text-lg font-semibold text-slate-900">Discount & tax</h2>
		<div class="grid gap-4 sm:grid-cols-2">
			<div>
				<label for="discount_type" class="mb-1 block text-sm font-medium text-slate-700"
					>Discount type</label
				>
				<select
					id="discount_type"
					name="discount_type"
					bind:value={discountType}
					class="w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 focus:border-slate-500 focus:ring-1 focus:ring-slate-500 focus:outline-none"
				>
					<option value="percentage">Percentage</option>
					<option value="fixed">Fixed amount</option>
				</select>
			</div>
			<div>
				<label for="discount_value" class="mb-1 block text-sm font-medium text-slate-700"
					>Discount value</label
				>
				<input
					id="discount_value"
					type="number"
					min="0"
					step={discountType === 'percentage' ? 1 : 0.01}
					bind:value={discountValue}
					class="w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 focus:border-slate-500 focus:ring-1 focus:ring-slate-500 focus:outline-none"
				/>
				{#if discountType === 'percentage'}
					<p class="mt-1 text-xs text-slate-500">% of subtotal</p>
				{/if}
			</div>
			<div>
				<label for="tax_percentage" class="mb-1 block text-sm font-medium text-slate-700"
					>Tax (%)</label
				>
				<input
					id="tax_percentage"
					type="number"
					name="tax_percentage"
					min="0"
					step="0.01"
					bind:value={taxPercentage}
					class="w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900 focus:border-slate-500 focus:ring-1 focus:ring-slate-500 focus:outline-none"
				/>
			</div>
		</div>
	</section>

	<!-- Summary -->
	<section class="rounded-xl border border-slate-200 bg-slate-50 p-6">
		<dl class="space-y-2 text-sm">
			<div class="flex justify-between">
				<dt class="text-slate-600">Subtotal</dt>
				<dd class="font-medium text-slate-900 tabular-nums">{formatCurrency(subtotal)}</dd>
			</div>
			{#if discountAmount > 0}
				<div class="flex justify-between">
					<dt class="text-slate-600">Discount</dt>
					<dd class="text-slate-700 tabular-nums">−{formatCurrency(discountAmount)}</dd>
				</div>
			{/if}
			{#if taxAmount > 0}
				<div class="flex justify-between">
					<dt class="text-slate-600">Tax</dt>
					<dd class="text-slate-700 tabular-nums">{formatCurrency(taxAmount)}</dd>
				</div>
			{/if}
			<div class="flex justify-between border-t border-slate-200 pt-3 text-base font-semibold">
				<dt class="text-slate-800">Total</dt>
				<dd class="text-slate-900 tabular-nums">{formatCurrency(total)}</dd>
			</div>
		</dl>
	</section>

	<div class="flex flex-wrap gap-3">
		<button
			type="submit"
			class="rounded-lg bg-slate-800 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-700 focus:ring-2 focus:ring-slate-500 focus:ring-offset-2 focus:outline-none"
		>
			{submitLabel}
		</button>
		<a
			href={cancelHref ?? (invoiceId ? `/invoice/${invoiceId}` : '/')}
			class="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
		>
			Cancel
		</a>
	</div>
</form>
