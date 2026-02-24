<script lang="ts">
	import { formatCurrency } from '$lib/invoice/currency';
	import type { InvoiceLineItem } from '$lib/invoice/types';

	interface Props {
		items: InvoiceLineItem[];
		readonly?: boolean;
	}

	let { items = [], readonly = true }: Props = $props();
</script>

<div class="overflow-x-auto rounded-lg border border-slate-200">
	<table class="min-w-full divide-y divide-slate-200 text-left text-sm">
		<thead class="bg-slate-50">
			<tr>
				<th scope="col" class="px-4 py-3 font-semibold text-slate-700">Description</th>
				<th scope="col" class="px-4 py-3 font-semibold text-slate-700 text-right">Quantity</th>
				<th scope="col" class="px-4 py-3 font-semibold text-slate-700 text-right">Unit Price</th>
				<th scope="col" class="px-4 py-3 font-semibold text-slate-700 text-right">Subtotal</th>
			</tr>
		</thead>
		<tbody class="divide-y divide-slate-200 bg-white">
			{#each items as item}
				<tr class="hover:bg-slate-50/50">
					<td class="px-4 py-3 text-slate-800">{item.description || '—'}</td>
					<td class="px-4 py-3 text-right tabular-nums text-slate-700">{item.quantity}</td>
					<td class="px-4 py-3 text-right tabular-nums text-slate-700">{formatCurrency(item.unit_price)}</td>
					<td class="px-4 py-3 text-right tabular-nums font-medium text-slate-800">{formatCurrency(item.subtotal)}</td>
				</tr>
			{/each}
		</tbody>
	</table>
</div>
