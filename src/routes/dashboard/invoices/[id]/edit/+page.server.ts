import { fail, redirect } from '@sveltejs/kit';
import { createClient } from '$lib/supabase/server';
import { getInvoice, updateInvoice } from '$lib/invoice/db';
import { isValidInvoiceId } from '$lib/invoice/invoiceId';
import { getUserMemberships, resolveActiveOrgId, getRoleForOrg } from '$lib/organisations/orgs';
import { canWrite } from '$lib/organisations/roles';
import type { InvoiceDetails } from '$lib/invoice/types';
import type { RequestEvent } from '@sveltejs/kit';

export async function load(event: RequestEvent) {
	const id = event.params.id;
	if (!id || !isValidInvoiceId(id)) return { invoice: null, notFound: true, invoiceId: id ?? '' };
	const supabase = createClient(event);
	let invoice = null;
	try {
		invoice = await getInvoice(supabase, id);
	} catch (e) {
		console.error(e);
	}
	return { invoice, notFound: !invoice, invoiceId: id };
}

export const actions = {
	update: async (event: RequestEvent) => {
		const formData = await event.request.formData();
		const id = formData.get('id');
		const detailsStr = formData.get('details');
		if (typeof id !== 'string' || !id || !isValidInvoiceId(id))
			return fail(400, { error: 'Invalid invoice ID' });
		if (typeof detailsStr !== 'string') return fail(400, { error: 'Missing invoice details' });
		let details: InvoiceDetails;
		try {
			details = JSON.parse(detailsStr) as InvoiceDetails;
		} catch {
			return fail(400, { error: 'Invalid invoice details' });
		}
		if (!details?.client?.name || !Array.isArray(details.items))
			return fail(400, { error: 'Invalid invoice structure' });
		const supabase = createClient(event);
		const {
			data: { user }
		} = await supabase.auth.getUser();
		if (!user) return fail(401, { error: 'Sign in to edit invoices.' });
		const memberships = await getUserMemberships(supabase, user.id);
		const activeOrgId = resolveActiveOrgId(event.cookies.get('active_org'), memberships as never);
		if (!activeOrgId || !canWrite(getRoleForOrg(memberships as never, activeOrgId))) {
			return fail(403, { error: 'Your role cannot edit invoices.' });
		}
		const { error } = await updateInvoice(supabase, id, details);
		if (error) {
			console.error(error);
			return fail(500, { error: 'Failed to update invoice' });
		}
		redirect(303, '/dashboard/invoices');
	}
};
