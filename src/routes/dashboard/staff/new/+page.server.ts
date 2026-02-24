import { fail, redirect } from '@sveltejs/kit';
import { createClient } from '$lib/supabase/server';
import { insertStaff } from '$lib/db/staff';
import type { RequestEvent } from '@sveltejs/kit';

export const actions = {
	create: async (event: RequestEvent) => {
		const formData = await event.request.formData();
		const full_name = formData.get('full_name')?.toString()?.trim();
		if (!full_name) return fail(400, { error: 'Name required' });
		const salaryVal = formData.get('salary')?.toString();
		const supabase = createClient(event);
		const { id, error } = await insertStaff(supabase, {
			full_name,
			role: formData.get('role')?.toString()?.trim() || null,
			email: formData.get('email')?.toString()?.trim() || null,
			phone: formData.get('phone')?.toString()?.trim() || null,
			salary: salaryVal ? parseFloat(salaryVal) : null,
			employment_type: (formData.get('employment_type') as 'full-time' | 'part-time' | 'contract') || null,
			status: (formData.get('status') as 'active' | 'inactive') || 'active'
		});
		if (error) return fail(500, { error: 'Failed to create' });
		redirect(303, id ? `/dashboard/staff/${id}` : '/dashboard/staff');
	}
};
