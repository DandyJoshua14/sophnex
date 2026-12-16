import { fail, redirect } from '@sveltejs/kit';
import { createAdminClient, createClient } from '$lib/supabase/server';
import { insertStaff, setStaffBranches } from '$lib/db/staff';
import { syncBranchVirtualTerminals } from '$lib/payments/virtual-terminal-sync';
import { getUserMemberships, resolveActiveOrgId, getRoleForOrg } from '$lib/organisations/orgs';
import { canWrite, canManageMembers } from '$lib/organisations/roles';
import { friendlyError } from '$lib/ui/friendly-error';
import type { RequestEvent } from '@sveltejs/kit';

export async function load(event: RequestEvent) {
	const supabase = createClient(event);
	const {
		data: { user }
	} = await supabase.auth.getUser();
	if (!user) return { branches: [], canAssignShop: false };
	const memberships = await getUserMemberships(supabase, user.id);
	const activeOrgId = resolveActiveOrgId(event.cookies.get('active_org'), memberships as never);
	const role = getRoleForOrg(memberships as never, activeOrgId);
	if (!activeOrgId) return { branches: [], canAssignShop: false };
	const admin = createAdminClient();
	const { data: branches } = await admin
		.from('branches')
		.select('id, name')
		.eq('org_id', activeOrgId)
		.order('name');
	return { branches: branches ?? [], canAssignShop: canManageMembers(role) };
}

export const actions = {
	create: async (event: RequestEvent) => {
		const formData = await event.request.formData();
		const full_name = formData.get('full_name')?.toString()?.trim();
		if (!full_name) return fail(400, { error: 'Name required' });
		const salaryStr = formData.get('salary')?.toString()?.replace(/,/g, '') ?? '';
		const salaryVal = salaryStr.trim() ? parseFloat(salaryStr) : null;
		const supabase = createClient(event);
		const {
			data: { user }
		} = await supabase.auth.getUser();
		if (!user) return fail(401, { error: 'Sign in to add staff.' });
		const memberships = await getUserMemberships(supabase, user.id);
		const activeOrgId = resolveActiveOrgId(event.cookies.get('active_org'), memberships as never);
		if (!activeOrgId) return fail(403, { error: 'Join an organisation before adding staff.' });
		if (!canWrite(getRoleForOrg(memberships as never, activeOrgId))) {
			return fail(403, { error: 'Your role cannot add staff.' });
		}
		// Only owners/admins assign staff to shops; a staffer may belong to
		// several shops (first checked becomes the primary branch_id).
		const branchIds = [
			...new Set(
				formData
					.getAll('branch_ids')
					.map((v) => String(v).trim())
					.filter(Boolean)
			)
		];
		const admin = createAdminClient();
		if (branchIds.length > 0) {
			if (!canManageMembers(getRoleForOrg(memberships as never, activeOrgId))) {
				return fail(403, { error: 'Only owners and admins can assign shops.' });
			}
			const { data: found } = await admin
				.from('branches')
				.select('id')
				.eq('org_id', activeOrgId)
				.in('id', branchIds);
			if ((found ?? []).length !== branchIds.length) return fail(400, { error: 'Unknown shop.' });
		}
		const branch_id = branchIds[0] ?? null;
		const whatsapp_number = formData.get('whatsapp_number')?.toString()?.trim() || null;
		if (whatsapp_number && !/^\+?[0-9\s-]{7,}$/.test(whatsapp_number)) {
			return fail(400, { error: 'Enter a valid WhatsApp number.' });
		}
		const { id, error } = await insertStaff(supabase, {
			full_name,
			role: formData.get('role')?.toString()?.trim() || null,
			email: formData.get('email')?.toString()?.trim() || null,
			phone: formData.get('phone')?.toString()?.trim() || null,
			whatsapp_number,
			salary: salaryVal ?? null,
			employment_type:
				(formData.get('employment_type') as 'full-time' | 'part-time' | 'contract') || null,
			status: (formData.get('status') as 'active' | 'inactive') || 'active',
			org_id: activeOrgId,
			branch_id
		});
		if (error) {
			console.error(error);
			return fail(500, { error: friendlyError(error, 'Failed to create') });
		}
		if (id && branchIds.length > 0) {
			const { error: linkError } = await setStaffBranches(admin, id, branchIds);
			if (linkError) console.error('Failed to save staff shop assignments:', linkError);
			// Existing virtual terminals at these shops pick up the new
			// staffer's WhatsApp number as a destination automatically.
			for (const bid of branchIds) {
				await syncBranchVirtualTerminals(admin, bid).catch((e) =>
					console.error('VT destination sync failed:', e)
				);
			}
		}
		redirect(303, '/dashboard/staff?added=1');
	}
};
