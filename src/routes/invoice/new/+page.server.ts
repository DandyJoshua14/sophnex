import { fail, redirect } from '@sveltejs/kit';
import { createClient } from '$lib/supabase/server';
import { getNextInvoiceId, insertInvoice } from '$lib/invoice/db';
import type { InvoiceDetails } from '$lib/invoice/types';

export const actions = {
	create: async (event) => {
		const formData = await event.request.formData();
		const detailsStr = formData.get('details');
		if (typeof detailsStr !== 'string') {
			return fail(400, { error: 'Missing invoice details' });
		}
		let details: InvoiceDetails;
		try {
			details = JSON.parse(detailsStr) as InvoiceDetails;
		} catch {
			return fail(400, { error: 'Invalid invoice details' });
		}
		if (!details?.client?.name || !Array.isArray(details.items)) {
			return fail(400, { error: 'Invalid invoice structure' });
		}
		const supabase = createClient(event);
		let id: string;
		try {
			id = await getNextInvoiceId(supabase);
		} catch (e) {
			console.error(e);
			return fail(500, { error: 'Failed to generate invoice ID' });
		}
		const { error } = await insertInvoice(supabase, id, details, 'unpaid');
		if (error) {
			console.error(error);
			return fail(500, { error: 'Failed to save invoice' });
		}
		redirect(303, `/invoice/${id}`);
	}
};
