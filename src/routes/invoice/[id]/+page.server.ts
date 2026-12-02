import { createAdminClient } from '$lib/supabase/server';
import { getInvoice } from '$lib/invoice/db';
import { getTotalPaidForInvoice } from '$lib/db/payments';
import { isValidInvoiceId } from '$lib/invoice/invoiceId';
import type { RequestEvent } from '@sveltejs/kit';

export async function load(event: RequestEvent) {
	const id = event.params.id;
	if (!id || !isValidInvoiceId(id)) {
		return { invoice: null, notFound: true, invoiceId: id ?? '', totalPaid: 0 };
	}
	// Public share links stay public (no sign-in): the admin client reads any
	// invoice, but drafts are never exposed — only sent/paid/unpaid invoices.
	const admin = createAdminClient();
	let invoice = null;
	let totalPaid = 0;
	try {
		invoice = await getInvoice(admin, id);
		if (invoice && invoice.status === 'draft') invoice = null;
		if (invoice) totalPaid = await getTotalPaidForInvoice(admin, id);
	} catch (e) {
		console.error(e);
	}
	return { invoice, notFound: !invoice, invoiceId: id, totalPaid };
}
