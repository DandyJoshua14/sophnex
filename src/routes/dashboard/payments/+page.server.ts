import { createClient } from '$lib/supabase/server';
import { getPayments } from '$lib/db/payments';
import type { RequestEvent } from '@sveltejs/kit';

export async function load(event: RequestEvent) {
	const supabase = createClient(event);
	const url = event.url;
	const page = Math.max(1, parseInt(url.searchParams.get('page') ?? '1', 10));
	const limit = 20;
	const offset = (page - 1) * limit;
	const method = url.searchParams.get('method') ?? '';
	const from = url.searchParams.get('from') ?? '';
	const to = url.searchParams.get('to') ?? '';
	const search = url.searchParams.get('q') ?? '';

	try {
		const { data: payments, total } = await getPayments(supabase, {
			limit,
			offset,
			method: method || undefined,
			from: from || undefined,
			to: to || undefined,
			search: search?.trim() || undefined
		});
		const invoiceIds = [...new Set((payments ?? []).map((p) => p.invoice_id).filter(Boolean) as string[])];
		let invoiceNames: Record<string, string> = {};
		if (invoiceIds.length > 0) {
			const { data: invRows } = await supabase.from('invoices').select('id, client_name').in('id', invoiceIds);
			invoiceNames = Object.fromEntries((invRows ?? []).map((r: { id: string; client_name: string | null }) => [r.id, r.client_name ?? '—']));
		}
		const paymentsWithNames = (payments ?? []).map((p) => ({
			...p,
			invoice_client_name: p.invoice_id ? (invoiceNames[p.invoice_id] ?? '—') : 'General'
		}));
		return {
			payments: paymentsWithNames,
			total,
			page,
			limit,
			totalPages: Math.ceil(total / limit) || 1,
			method,
			from,
			to,
			search
		};
	} catch (e) {
		console.error(e);
		return { payments: [], total: 0, page: 1, limit, totalPages: 1, method, from, to, search: '' };
	}
}
