import { createClient } from '$lib/supabase/server';
import { getInvoices } from '$lib/invoice/db';
import { getTotalPaidForInvoice } from '$lib/db/payments';
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

/** GET ?q=... - Search invoices by ID or client name; returns unpaid/sent/draft only, with remaining balance for dropdown. */
export const GET: RequestHandler = async (event) => {
	const q = (event.url.searchParams.get('q') ?? '').trim();
	if (!q) return json({ invoices: [] });

	const supabase = createClient(event);
	const { data: list } = await getInvoices(supabase, { limit: 20, search: q });
	const unpaid = (list ?? []).filter((inv) => inv.status !== 'paid');
	const withRemaining = await Promise.all(
		unpaid.map(async (inv) => {
			const total = Number(inv.total_amount ?? 0);
			const paid = await getTotalPaidForInvoice(supabase, inv.id);
			const remaining = Math.round((total - paid) * 100) / 100;
			return {
				id: inv.id,
				client_name: inv.client_name ?? '—',
				total_amount: total,
				remaining
			};
		})
	);
	return json({ invoices: withRemaining });
};
