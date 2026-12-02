import { redirect } from '@sveltejs/kit';
import { createClient } from '$lib/supabase/server';
import { getStaffById, updateStaff } from '$lib/db/staff';
import { getUserMemberships, resolveActiveOrgId, getRoleForOrg } from '$lib/organisations/orgs';
import { canWrite } from '$lib/organisations/roles';
import type { RequestEvent } from '@sveltejs/kit';

export async function load(event: RequestEvent) {
	const id = event.params.id;
	if (!id) return { staff: null };
	const supabase = createClient(event);
	const staff = await getStaffById(supabase, id).catch(() => null);
	return { staff };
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
		const { error } = await updateStaff(supabase, id, {
			full_name: formData.get('full_name')?.toString() ?? null,
			role: formData.get('role')?.toString() ?? null,
			email: formData.get('email')?.toString() ?? null,
			phone: formData.get('phone')?.toString() ?? null,
			salary: salaryVal,
			employment_type:
				(formData.get('employment_type') as 'full-time' | 'part-time' | 'contract') ?? null,
			status: (formData.get('status') as 'active' | 'inactive') ?? null
		});
		if (error) return { error: 'Failed to update' };
		redirect(303, '/dashboard/staff?updated=1');
	}
};
