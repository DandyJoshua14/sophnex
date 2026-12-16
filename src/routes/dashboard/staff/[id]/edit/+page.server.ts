import { redirect } from '@sveltejs/kit';
import { createAdminClient, createClient } from '$lib/supabase/server';
import { getStaffBranchIds, getStaffById, setStaffBranches, updateStaff } from '$lib/db/staff';
import { syncBranchVirtualTerminals } from '$lib/payments/virtual-terminal-sync';
import { uniqueBranchIds } from '$lib/db/terminals';
import { getUserMemberships, resolveActiveOrgId, getRoleForOrg } from '$lib/organisations/orgs';
import { canWrite, canManageMembers } from '$lib/organisations/roles';
import type { RequestEvent } from '@sveltejs/kit';

export async function load(event: RequestEvent) {
	const id = event.params.id;
	if (!id)
		return { staff: null, branches: [], canAssignShop: false, staffBranchIds: [] as string[] };
	const supabase = createClient(event);
	const staff = await getStaffById(supabase, id).catch(() => null);
	let branches: { id: string; name: string }[] = [];
	let canAssignShop = false;
	let assignedBranchIds: string[] = [];
	try {
		const {
			data: { user }
		} = await supabase.auth.getUser();
		if (user) {
			const memberships = await getUserMemberships(supabase, user.id);
			const activeOrgId = resolveActiveOrgId(event.cookies.get('active_org'), memberships as never);
			canAssignShop = canManageMembers(getRoleForOrg(memberships as never, activeOrgId));
			if (activeOrgId) {
				const admin = createAdminClient();
				const { data } = await admin
					.from('branches')
					.select('id, name')
					.eq('org_id', activeOrgId)
					.order('name');
				branches = (data ?? []) as { id: string; name: string }[];
			}
			if (staff) {
				const admin = createAdminClient();
				const junction = await getStaffBranchIds(admin, (staff as { id: string }).id).catch(
					() => []
				);
				assignedBranchIds = uniqueBranchIds([
					(staff as { branch_id?: string | null }).branch_id,
					...junction
				]);
			}
		}
	} catch {
		/* form still renders; shop assignment just unavailable */
	}
	return { staff, branches, canAssignShop, staffBranchIds: assignedBranchIds };
}

export const actions = {
	update: async (event: RequestEvent) => {
		const formData = await event.request.formData();
		const id = formData.get('id')?.toString();
		if (!id) return { error: 'Missing id' };
		const salaryStr = formData.get('salary')?.toString()?.replace(/,/g, '') ?? '';
		const salaryVal = salaryStr.trim() ? parseFloat(salaryStr) : null;
		const supabase = createClient(event);
		const {
			data: { user }
		} = await supabase.auth.getUser();
		if (!user) return { error: 'Sign in to edit staff.' };
		const memberships = await getUserMemberships(supabase, user.id);
		const activeOrgId = resolveActiveOrgId(event.cookies.get('active_org'), memberships as never);
		if (!activeOrgId || !canWrite(getRoleForOrg(memberships as never, activeOrgId))) {
			return { error: 'Your role cannot edit staff.' };
		}
		// Only owners/admins reassign shops; everyone else leaves it untouched.
		// The multi-shop checkboxes only render for managers, so a missing
		// field means "not editing assignments" (preserve existing).
		const hasBranchField = formData.has('branch_ids');
		const branchIds = [
			...new Set(
				formData
					.getAll('branch_ids')
					.map((v) => String(v).trim())
					.filter(Boolean)
			)
		];
		const admin = createAdminClient();
		if (hasBranchField && branchIds.length > 0) {
			if (!canManageMembers(getRoleForOrg(memberships as never, activeOrgId))) {
				return { error: 'Only owners and admins can assign shops.' };
			}
			const { data: found } = await admin
				.from('branches')
				.select('id')
				.eq('org_id', activeOrgId)
				.in('id', branchIds);
			if ((found ?? []).length !== branchIds.length) return { error: 'Unknown shop.' };
		}
		const whatsapp_number = formData.get('whatsapp_number')?.toString()?.trim() || null;
		if (whatsapp_number && !/^\+?[0-9\s-]{7,}$/.test(whatsapp_number)) {
			return { error: 'Enter a valid WhatsApp number.' };
		}
		// Snapshot pre-edit state so virtual-terminal destinations can be
		// re-synced for every shop this staffer is leaving or joining.
		const oldStaff = await getStaffById(admin, id).catch(() => null);
		const oldWhatsapp =
			(oldStaff as { whatsapp_number?: string | null } | null)?.whatsapp_number ?? null;
		const oldBranchIds = uniqueBranchIds([
			(oldStaff as { branch_id?: string | null } | null)?.branch_id,
			...(await getStaffBranchIds(admin, id).catch(() => []))
		]);
		const { error } = await updateStaff(supabase, id, {
			full_name: formData.get('full_name')?.toString() ?? null,
			role: formData.get('role')?.toString() ?? null,
			email: formData.get('email')?.toString() ?? null,
			phone: formData.get('phone')?.toString() ?? null,
			whatsapp_number,
			salary: salaryVal,
			employment_type:
				(formData.get('employment_type') as 'full-time' | 'part-time' | 'contract') ?? null,
			status: (formData.get('status') as 'active' | 'inactive') ?? null,
			...(hasBranchField ? { branch_id: branchIds[0] ?? null } : {})
		});
		if (error) return { error: 'Failed to update' };
		if (hasBranchField) {
			const { error: linkError } = await setStaffBranches(admin, id, branchIds);
			if (linkError) {
				console.error('Failed to save staff shop assignments:', linkError);
				return { error: 'Staff updated, but shop assignments could not be saved.' };
			}
		}
		// Re-sync Paystack destinations for affected shops (assignments or
		// WhatsApp number changed) — adds/removes numbers on their terminals.
		if (hasBranchField || whatsapp_number !== oldWhatsapp) {
			const affected = uniqueBranchIds([...oldBranchIds, ...(hasBranchField ? branchIds : [])]);
			for (const bid of affected) {
				await syncBranchVirtualTerminals(admin, bid).catch((e) =>
					console.error('VT destination sync failed:', e)
				);
			}
		}
		redirect(303, '/dashboard/staff?updated=1');
	}
};
