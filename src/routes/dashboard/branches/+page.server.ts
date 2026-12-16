import { fail } from '@sveltejs/kit';
import type { Actions, RequestEvent } from './$types';
import { requireOrgContext } from '$lib/organisations/server';
import { canWrite } from '$lib/organisations/roles';
import { friendlyError } from '$lib/ui/friendly-error';

export async function load(event: RequestEvent) {
	const { admin, orgId } = await requireOrgContext(event);
	if (!orgId) return { branches: [], orgId: null };

	const { data: branches } = await admin
		.from('branches')
		.select('id, name, district, status, created_at')
		.eq('org_id', orgId)
		.order('created_at', { ascending: true });

	const { data: terminals } = await admin
		.from('terminals')
		.select('id, branch_id')
		.eq('org_id', orgId);

	const terminalCount = new Map<string, number>();
	for (const t of terminals ?? []) {
		if (!t.branch_id) continue;
		terminalCount.set(t.branch_id, (terminalCount.get(t.branch_id) ?? 0) + 1);
	}

	// Distinct staff per branch: primary staff.branch_id + junction assignments.
	const { data: staffRows } = await admin.from('staff').select('id, branch_id').eq('org_id', orgId);
	const staffIds = ((staffRows ?? []) as { id: string }[]).map((s) => s.id);
	const staffByBranch = new Map<string, Set<string>>();
	const addStaff = (branchId: string | null | undefined, staffId: string) => {
		if (!branchId) return;
		const set = staffByBranch.get(branchId) ?? new Set<string>();
		set.add(staffId);
		staffByBranch.set(branchId, set);
	};
	for (const s of (staffRows ?? []) as { id: string; branch_id?: string | null }[]) {
		addStaff(s.branch_id, s.id);
	}
	if (staffIds.length > 0) {
		const { data: links } = await admin
			.from('staff_branches')
			.select('staff_id, branch_id')
			.in('staff_id', staffIds);
		for (const l of (links ?? []) as { staff_id: string; branch_id: string }[]) {
			addStaff(l.branch_id, l.staff_id);
		}
	}

	return {
		orgId,
		branches: (branches ?? []).map((b) => ({
			...b,
			terminal_count: terminalCount.get(b.id) ?? 0,
			staff_count: staffByBranch.get(b.id)?.size ?? 0
		}))
	};
}

export const actions: Actions = {
	create: async (event) => {
		const { admin, orgId, role, user } = await requireOrgContext(event);
		if (!orgId || !canWrite(role)) return fail(403, { error: 'Your role cannot manage branches.' });
		const formData = await event.request.formData();
		const name = String(formData.get('name') ?? '').trim();
		const district = String(formData.get('district') ?? '').trim() || null;
		const status = String(formData.get('status') ?? 'online');
		if (!name) return fail(400, { error: 'Branch name is required.' });
		if (!['online', 'busy', 'offline'].includes(status))
			return fail(400, { error: 'Invalid status.' });
		const { error } = await admin
			.from('branches')
			.insert({ org_id: orgId, name, district, status, created_by: user.id });
		if (error) return fail(400, { error: friendlyError(error) });
		return { success: `Branch "${name}" added.` };
	},
	setStatus: async (event) => {
		const { admin, orgId, role } = await requireOrgContext(event);
		if (!orgId || !canWrite(role)) return fail(403, { error: 'Your role cannot manage branches.' });
		const formData = await event.request.formData();
		const id = String(formData.get('id') ?? '');
		const status = String(formData.get('status') ?? '');
		if (!['online', 'busy', 'offline'].includes(status))
			return fail(400, { error: 'Invalid status.' });
		const { error } = await admin
			.from('branches')
			.update({ status })
			.eq('id', id)
			.eq('org_id', orgId);
		if (error) return fail(400, { error: friendlyError(error) });
		return { success: 'Branch status updated.' };
	},
	delete: async (event) => {
		const { admin, orgId, role } = await requireOrgContext(event);
		if (!orgId || !canWrite(role)) return fail(403, { error: 'Your role cannot manage branches.' });
		const formData = await event.request.formData();
		const id = String(formData.get('id') ?? '');
		const { error } = await admin.from('branches').delete().eq('id', id).eq('org_id', orgId);
		if (error) return fail(400, { error: friendlyError(error) });
		return { success: 'Branch deleted.' };
	}
};
