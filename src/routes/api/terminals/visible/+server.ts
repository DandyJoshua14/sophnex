import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { requireOrgContext } from '$lib/organisations/server';
import { getVisibleTerminals, staffBranchIds } from '$lib/db/terminals';

/**
 * Terminals the signed-in user may pay through, for the payment form's
 * Shop -> Terminal pickers. Managers see every active org terminal;
 * everyone else sees only their own shop's terminals (owner-assigned).
 * Optional ?branch_id= narrows to one shop.
 */
export const GET: RequestHandler = async (event) => {
	const { admin, orgId, role, user } = await requireOrgContext(event).catch(() => ({
		admin: null,
		orgId: null,
		role: null,
		user: null
	}));
	if (!admin || !orgId || !user) {
		return json({ error: 'Sign in to view terminals.' }, { status: 401 });
	}

	const branchId = event.url.searchParams.get('branch_id') || null;
	const terminals = await getVisibleTerminals(admin, {
		orgId,
		role,
		userEmail: user.email ?? '',
		branchId
	}).catch((e) => {
		console.error('Visible terminals failed:', e);
		return [];
	});

	const branches = await staffBranchIds(admin, orgId, user.email ?? '').catch(() => []);
	const managed = role === 'owner' || role === 'admin';
	let shops: { id: string; name: string }[] = [];
	if (managed) {
		const { data } = await admin
			.from('branches')
			.select('id, name')
			.eq('org_id', orgId)
			.order('name');
		shops = (data ?? []) as { id: string; name: string }[];
	} else if (branches.length > 0) {
		const { data } = await admin.from('branches').select('id, name').in('id', branches);
		shops = (data ?? []) as { id: string; name: string }[];
	}

	return json({ terminals, shops, managed });
};
