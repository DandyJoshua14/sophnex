import { createClient } from '$lib/supabase/server';
import { getInvoices } from '$lib/invoice/db';
import type { RequestEvent } from '@sveltejs/kit';

export async function load(event: RequestEvent) {
	const supabase = createClient(event);
	const url = event.url;
	const page = Math.max(1, parseInt(url.searchParams.get('page') ?? '1', 10));
	const limit = 20;
	const offset = (page - 1) * limit;
	const status = url.searchParams.get('status') as 'unpaid' | 'draft' | 'sent' | 'paid' | null;
	const search = url.searchParams.get('q') ?? '';
	const sortBy = (url.searchParams.get('sort') ?? 'date_created') as 'date_created' | 'total_amount';
	const sortDir = (url.searchParams.get('dir') ?? 'desc') as 'asc' | 'desc';

	const { data: invoices, total } = await getInvoices(supabase, {
		limit,
		offset,
		status: status ?? undefined,
		search: search || undefined,
		sortBy,
		sortDir
	});

	return {
		invoices,
		total,
		page,
		limit,
		totalPages: Math.ceil(total / limit) || 1,
		status,
		search,
		sortBy,
		sortDir
	};
}
