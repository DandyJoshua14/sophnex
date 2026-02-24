import { createClient } from '$lib/supabase/server';
import { addProjectExpense } from '$lib/db/projectExpenses';
import { logActivity } from '$lib/db/activityLogs';
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async (event) => {
	const projectId = event.params.id;
	if (!projectId) return json({ error: 'Missing project id' }, { status: 400 });
	let body: { amount: number; category?: string; description?: string; receipt_url?: string };
	try {
		body = await event.request.json();
	} catch {
		return json({ error: 'Invalid body' }, { status: 400 });
	}
	const amount = Number(body.amount);
	if (isNaN(amount) || amount <= 0) return json({ error: 'Valid amount required' }, { status: 400 });

	const supabase = createClient(event);
	const { id, error } = await addProjectExpense(supabase, {
		project_id: projectId,
		amount,
		category: body.category,
		description: body.description,
		receipt_url: body.receipt_url
	});
	if (error) return json({ error: 'Failed to add expense' }, { status: 500 });
	await logActivity(supabase, {
		project_id: projectId,
		action_type: 'created',
		entity_type: 'project_expense',
		entity_id: id ?? undefined,
		details: { amount, category: body.category }
	});
	return json({ id });
};
