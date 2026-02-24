import { redirect } from '@sveltejs/kit';
import { createClient } from '$lib/supabase/server';
import { getProjectById, updateProject } from '$lib/db/projects';
import type { RequestEvent } from '@sveltejs/kit';

export async function load(event: RequestEvent) {
	const id = event.params.id;
	if (!id) return { project: null };
	const supabase = createClient(event);
	const project = await getProjectById(supabase, id).catch(() => null);
	return { project };
}

export const actions = {
	update: async (event: RequestEvent) => {
		const formData = await event.request.formData();
		const id = formData.get('id')?.toString();
		if (!id) return { error: 'Missing id' };
		const budgetVal = formData.get('budget')?.toString();
		const spentVal = formData.get('amount_spent')?.toString();
		const supabase = createClient(event);
		const { error } = await updateProject(supabase, id, {
			name: formData.get('name')?.toString() ?? null,
			client_name: formData.get('client_name')?.toString() ?? null,
			description: formData.get('description')?.toString() ?? null,
			status: (formData.get('status') as 'planning' | 'ongoing' | 'completed' | 'on-hold') ?? null,
			budget: budgetVal ? parseFloat(budgetVal) : null,
			amount_spent: spentVal ? parseFloat(spentVal) : null,
			start_date: formData.get('start_date')?.toString() ?? null,
			due_date: formData.get('due_date')?.toString() ?? null
		});
		if (error) return { error: 'Failed to update' };
		redirect(303, `/dashboard/projects/${id}`);
	}
};
