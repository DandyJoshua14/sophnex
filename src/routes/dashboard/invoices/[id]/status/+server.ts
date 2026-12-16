import { createAdminClient, createClient } from '$lib/supabase/server';
import { getInvoice, updateInvoiceStatus } from '$lib/invoice/db';
import { insertPayment, getTotalPaidForInvoice } from '$lib/db/payments';
import { getUserMemberships, resolveActiveOrgId, getRoleForOrg } from '$lib/organisations/orgs';
import { canWrite } from '$lib/organisations/roles';
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async (event) => {
	const id = event.params.id;
	if (!id) return json({ error: 'Missing invoice id' }, { status: 400 });
	let body: { status?: string };
	try {
		body = await event.request.json();
	} catch {
		return json({ error: 'Invalid request body' }, { status: 400 });
	}
	const status = body.status;
	if (status !== 'unpaid' && status !== 'draft' && status !== 'sent' && status !== 'paid') {
		return json({ error: 'Invalid status' }, { status: 400 });
	}

	const supabase = createClient(event);
	const {
		data: { user }
	} = await supabase.auth.getUser();
	if (!user) return json({ error: 'Sign in to update invoices.' }, { status: 401 });
	const admin = createAdminClient();
	const memberships = await getUserMemberships(admin, user.id);
	const activeOrgId = resolveActiveOrgId(event.cookies.get('active_org'), memberships as never);
	if (!activeOrgId || !canWrite(getRoleForOrg(memberships as never, activeOrgId))) {
		return json({ error: 'Your role cannot update invoices.' }, { status: 403 });
	}
	// Org check up front (admin reads would otherwise widen access by
	// enumerable invoice ID): tagged invoices must match the active org.
	const existing = await getInvoice(admin, id).catch(() => null);
	if (!existing) return json({ error: 'Invoice not found' }, { status: 404 });
	const invoiceOrg = (existing as { org_id?: string | null }).org_id ?? null;
	if (invoiceOrg && invoiceOrg !== activeOrgId) {
		return json({ error: 'Invoice belongs to another organisation.' }, { status: 403 });
	}
	if (status === 'paid') {
		const inv = existing;
		const total = Number(inv.total_amount ?? 0);
		const totalPaid = await getTotalPaidForInvoice(admin, id);
		const remaining = Math.round((total - totalPaid) * 100) / 100;
		if (remaining > 0) {
			const { error: payErr } = await insertPayment(admin, {
				invoice_id: id,
				amount: remaining,
				payment_method: 'Marked paid',
				notes: 'Auto-created when invoice marked paid',
				org_id: invoiceOrg ?? activeOrgId
			});
			if (payErr) {
				const message = payErr instanceof Error ? payErr.message : String(payErr);
				return json({ error: message || 'Failed to record payment' }, { status: 500 });
			}
		}
	}
	const { error: updateErr } = await updateInvoiceStatus(admin, id, status);
	if (updateErr) {
		const message = updateErr instanceof Error ? updateErr.message : String(updateErr);
		return json({ error: message || 'Failed to update status' }, { status: 500 });
	}
	return json({ ok: true });
};
