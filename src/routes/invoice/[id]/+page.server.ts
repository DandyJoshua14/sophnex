import { createAdminClient } from '$lib/supabase/server';
import { getInvoice } from '$lib/invoice/db';
import { getTotalPaidForInvoice } from '$lib/db/payments';
import { getUserMemberships, resolveActiveOrgId } from '$lib/organisations/orgs';
import { isValidInvoiceId } from '$lib/invoice/invoiceId';
import type { RequestEvent } from '@sveltejs/kit';

export async function load(event: RequestEvent) {
	const id = event.params.id;
	if (!id || !isValidInvoiceId(id)) {
		return { invoice: null, notFound: true, invoiceId: id ?? '', totalPaid: 0, org: null };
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
	// Branding follows the invoice's organisation; for legacy untagged
	// invoices fall back to the signed-in viewer's active org.
	let orgId = (invoice as { org_id?: string | null } | null)?.org_id ?? null;
	if (!orgId && event.locals.user) {
		try {
			const memberships = await getUserMemberships(admin, event.locals.user.id);
			orgId = resolveActiveOrgId(event.cookies.get('active_org'), memberships as never);
		} catch {
			/* public rendering still works, just unbranded */
		}
	}
	let org: { name: string | null; logo_url: string | null } | null = null;
	if (orgId) {
		const { data } = await admin
			.from('organisations')
			.select('name, logo_url')
			.eq('id', orgId)
			.maybeSingle();
		org = (data as { name: string | null; logo_url: string | null } | null) ?? null;
	}
	return { invoice, notFound: !invoice, invoiceId: id, totalPaid, org };
}
