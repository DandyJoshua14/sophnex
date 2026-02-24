import { createClient } from '$lib/supabase/server';
import { deleteProjectExpense } from '$lib/db/projectExpenses';
import { logActivity } from '$lib/db/activityLogs';
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

export const DELETE: RequestHandler = async (event) => {
	const projectId = event.params.id;
	const expenseId = event.params.expenseId;
	if (!projectId || !expenseId) return json({ error: 'Missing id' }, { status: 400 });

	const supabase = createClient(event);
	const { error } = await deleteProjectExpense(supabase, expenseId);
	if (error) return json({ error: 'Failed to delete' }, { status: 500 });
	await logActivity(supabase, {
		project_id: projectId,
		action_type: 'deleted',
		entity_type: 'project_expense',
		entity_id: expenseId
	});
	return json({ ok: true });
};
