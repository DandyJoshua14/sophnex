import { fail, redirect } from '@sveltejs/kit';
import { createClient } from '$lib/supabase/server';
import { insertStaff } from '$lib/db/staff';
import { getUserMemberships, resolveActiveOrgId, getRoleForOrg } from '$lib/organisations/orgs';
import { canWrite } from '$lib/organisations/roles';
import { friendlyError } from '$lib/ui/friendly-error';
import type { RequestEvent } from '@sveltejs/kit';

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
		const { id, error } = await insertStaff(supabase, {
			full_name,
			role: formData.get('role')?.toString()?.trim() || null,
			email: formData.get('email')?.toString()?.trim() || null,
			phone: formData.get('phone')?.toString()?.trim() || null,
			salary: salaryVal ?? null,
			employment_type:
				(formData.get('employment_type') as 'full-time' | 'part-time' | 'contract') || null,
			status: (formData.get('status') as 'active' | 'inactive') || 'active',
			org_id: activeOrgId
		});
		if (error) {
			console.error(error);
			return fail(500, { error: friendlyError(error, 'Failed to create') });
		}
		redirect(303, '/dashboard/staff?added=1');
	}
};
