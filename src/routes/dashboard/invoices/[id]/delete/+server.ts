import { createClient } from '$lib/supabase/server';
import { deleteInvoice } from '$lib/invoice/db';
import { getUserMemberships, resolveActiveOrgId, getRoleForOrg } from '$lib/organisations/orgs';
import { canWrite } from '$lib/organisations/roles';
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async (event) => {
	const id = event.params.id;
	if (!id) return json({ error: 'Missing id' }, { status: 400 });
	const supabase = createClient(event);
	const {
		data: { user }
	} = await supabase.auth.getUser();
	if (!user) return json({ error: 'Sign in to delete invoices.' }, { status: 401 });
	const memberships = await getUserMemberships(supabase, user.id);
	const activeOrgId = resolveActiveOrgId(event.cookies.get('active_org'), memberships as never);
	if (!activeOrgId || !canWrite(getRoleForOrg(memberships as never, activeOrgId))) {
		return json({ error: 'Your role cannot delete invoices.' }, { status: 403 });
	}
	const { error } = await deleteInvoice(supabase, id);
	if (error) {
		const message = error instanceof Error ? error.message : String(error);
		return json({ error: message || 'Failed to delete invoice' }, { status: 500 });
	}
	return json({ ok: true });
};
