import { fail } from '@sveltejs/kit';
import type { Actions, RequestEvent } from './$types';
import { requireOrgContext } from '$lib/organisations/server';
import { canWrite } from '$lib/organisations/roles';
import { friendlyError } from '$lib/ui/friendly-error';

export async function load(event: RequestEvent) {
	const { admin, orgId } = await requireOrgContext(event);
	if (!orgId) return { terminals: [], branches: [], orgId: null };

	const [{ data: terminals }, { data: branches }] = await Promise.all([
		admin
			.from('terminals')
			.select('id, label, status, branch_id, kind, created_at')
			.eq('org_id', orgId)
			.order('created_at', { ascending: true }),
		admin.from('branches').select('id, name').eq('org_id', orgId).order('name')
	]);

	const branchName = new Map((branches ?? []).map((b) => [b.id, b.name]));
	return {
		orgId,
		branches: branches ?? [],
		terminals: (terminals ?? []).map((t) => ({
			...t,
			branch_name: (t.branch_id && branchName.get(t.branch_id)) || 'Unassigned'
		}))
	};
}

export const actions: Actions = {
	create: async (event) => {
		const { admin, orgId, role, user } = await requireOrgContext(event);
		if (!orgId || !canWrite(role))
			return fail(403, { error: 'Your role cannot manage terminals.' });
		const formData = await event.request.formData();
		const label = String(formData.get('label') ?? '').trim();
		const branch_id = String(formData.get('branch_id') ?? '') || null;
		const status = String(formData.get('status') ?? 'active');
		const kind = String(formData.get('kind') ?? 'physical');
		if (!label) return fail(400, { error: 'Terminal label is required.' });
		if (!['active', 'inactive'].includes(status)) return fail(400, { error: 'Invalid status.' });
		if (!['physical', 'virtual'].includes(kind))
			return fail(400, { error: 'Invalid terminal kind.' });
		const { error } = await admin
			.from('terminals')
			.insert({ org_id: orgId, branch_id, label, status, kind, created_by: user.id });
		if (error) return fail(400, { error: friendlyError(error) });
		return { success: `Terminal "${label}" registered.` };
	},
	setStatus: async (event) => {
		const { admin, orgId, role } = await requireOrgContext(event);
		if (!orgId || !canWrite(role))
			return fail(403, { error: 'Your role cannot manage terminals.' });
		const formData = await event.request.formData();
		const id = String(formData.get('id') ?? '');
		const status = String(formData.get('status') ?? '');
		if (!['active', 'inactive'].includes(status)) return fail(400, { error: 'Invalid status.' });
		const { error } = await admin
			.from('terminals')
			.update({ status })
			.eq('id', id)
			.eq('org_id', orgId);
		if (error) return fail(400, { error: friendlyError(error) });
		return { success: 'Terminal status updated.' };
	},
	assign: async (event) => {
		const { admin, orgId, role } = await requireOrgContext(event);
		if (!orgId || !canWrite(role))
			return fail(403, { error: 'Your role cannot manage terminals.' });
		const formData = await event.request.formData();
		const id = String(formData.get('id') ?? '');
		const branch_id = String(formData.get('branch_id') ?? '') || null;
		const { error } = await admin
			.from('terminals')
			.update({ branch_id })
			.eq('id', id)
			.eq('org_id', orgId);
		if (error) return fail(400, { error: friendlyError(error) });
		return { success: 'Terminal assigned.' };
	},
	delete: async (event) => {
		const { admin, orgId, role } = await requireOrgContext(event);
		if (!orgId || !canWrite(role))
			return fail(403, { error: 'Your role cannot manage terminals.' });
		const formData = await event.request.formData();
		const id = String(formData.get('id') ?? '');
		const { error } = await admin.from('terminals').delete().eq('id', id).eq('org_id', orgId);
		if (error) return fail(400, { error: friendlyError(error) });
		return { success: 'Terminal removed.' };
	}
};
