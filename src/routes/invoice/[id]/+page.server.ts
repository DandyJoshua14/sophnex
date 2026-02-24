import { createClient } from '$lib/supabase/server';
import { getInvoice } from '$lib/invoice/db';
import { isValidInvoiceId } from '$lib/invoice/invoiceId';
import type { RequestEvent } from '@sveltejs/kit';

export async function load(event: RequestEvent) {
	const id = event.params.id;
	if (!id || !isValidInvoiceId(id)) {
		return { invoice: null, notFound: true, invoiceId: id ?? '' };
	}
	const supabase = createClient(event);
	let invoice = null;
	try {
		invoice = await getInvoice(supabase, id);
	} catch (e) {
		console.error(e);
	}
	return { invoice, notFound: !invoice, invoiceId: id };
}
