import { fail, redirect } from '@sveltejs/kit';
import { createAdminClient, createClient } from '$lib/supabase/server';
import { getNextInvoiceId, insertInvoice } from '$lib/invoice/db';
import { isDuplicateKeyError } from '$lib/invoice/invoiceId';
import { getUserMemberships, resolveActiveOrgId, getRoleForOrg } from '$lib/organisations/orgs';
import { canWrite } from '$lib/organisations/roles';
import { friendlyError } from '$lib/ui/friendly-error';
import type { InvoiceDetails } from '$lib/invoice/types';
import type { RequestEvent } from '@sveltejs/kit';

export async function load(event: RequestEvent) {
	const supabase = createClient(event);
	const {
		data: { user }
	} = await supabase.auth.getUser();
	if (!user) return { virtualTerminals: [] as { id: string; label: string }[] };
	const admin = createAdminClient();
	const memberships = await getUserMemberships(admin, user.id);
	const activeOrgId = resolveActiveOrgId(event.cookies.get('active_org'), memberships as never);
	if (!activeOrgId) return { virtualTerminals: [] as { id: string; label: string }[] };
	const { data } = await admin
		.from('terminals')
		.select('id, label')
		.eq('org_id', activeOrgId)
		.eq('kind', 'virtual')
		.eq('status', 'active')
		.order('label');
	return { virtualTerminals: (data ?? []) as { id: string; label: string }[] };
}

export const actions = {
	create: async (event) => {
		const formData = await event.request.formData();
		const detailsStr = formData.get('details');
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
		if (!user) return fail(401, { error: 'Sign in to create invoices.' });
		// Resolve membership via the admin client so a session/RLS hiccup can
		// never mis-scope the tag written onto the new invoice.
		const admin = createAdminClient();
		const memberships = await getUserMemberships(admin, user.id);
		const activeOrgId = resolveActiveOrgId(event.cookies.get('active_org'), memberships as never);
		if (!activeOrgId) return fail(403, { error: 'Join an organisation before creating invoices.' });
		if (!canWrite(getRoleForOrg(memberships as never, activeOrgId))) {
			return fail(403, { error: 'Your role cannot create invoices.' });
		}
		const virtualTerminalId = formData.get('virtual_terminal_id')?.toString().trim() || null;
		if (virtualTerminalId) {
			const { data: vt } = await admin
				.from('terminals')
				.select('id')
				.eq('id', virtualTerminalId)
				.eq('org_id', activeOrgId)
				.eq('kind', 'virtual')
				.eq('status', 'active')
				.maybeSingle();
			if (!vt) return fail(400, { error: 'Unknown or inactive virtual terminal.' });
		}
		let id: string;
		try {
			id = await getNextInvoiceId(admin);
		} catch (e) {
			console.error(e);
			return fail(500, { error: 'Failed to generate invoice ID' });
		}
		let result = await insertInvoice(admin, id, details, 'unpaid', activeOrgId, virtualTerminalId);
		if (result.error && isDuplicateKeyError(result.error)) {
			// Same-day ID race (e.g. double submit): regenerate once and retry.
			console.error('Invoice ID collision, retrying:', result.error);
			try {
				id = await getNextInvoiceId(admin);
			} catch (e) {
				console.error(e);
				return fail(500, { error: 'Failed to generate invoice ID' });
			}
			result = await insertInvoice(admin, id, details, 'unpaid', activeOrgId, virtualTerminalId);
		}
		if (result.error) {
			console.error(result.error);
			return fail(500, { error: friendlyError(result.error, 'Failed to save invoice') });
		}
		throw redirect(303, '/dashboard/invoices');
	}
};
