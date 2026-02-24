import { fail, redirect } from '@sveltejs/kit';
import { createClient } from '$lib/supabase/server';
import { insertProject } from '$lib/db/projects';
import type { RequestEvent } from '@sveltejs/kit';

export const actions = {
	create: async (event: RequestEvent) => {
		const formData = await event.request.formData();
		const name = formData.get('name')?.toString()?.trim();
		if (!name) return fail(400, { error: 'Name required' });
		const supabase = createClient(event);
		const budgetVal = formData.get('budget')?.toString();
		const { id, error } = await insertProject(supabase, {
			name,
			client_name: formData.get('client_name')?.toString()?.trim() || null,
			description: formData.get('description')?.toString()?.trim() || null,
			status: (formData.get('status') as 'planning' | 'ongoing' | 'completed' | 'on-hold') || 'planning',
			budget: budgetVal ? parseFloat(budgetVal) : null,
			start_date: formData.get('start_date')?.toString() || null,
			due_date: formData.get('due_date')?.toString() || null
		});
		if (error) return fail(500, { error: 'Failed to create' });
		redirect(303, id ? `/dashboard/projects/${id}` : '/dashboard/projects');
	}
};
