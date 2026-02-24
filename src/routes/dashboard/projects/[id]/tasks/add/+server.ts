import { createClient } from '$lib/supabase/server';
import { createTask } from '$lib/db/tasks';
import { logActivity } from '$lib/db/activityLogs';
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async (event) => {
	const projectId = event.params.id;
	if (!projectId) return json({ error: 'Missing project id' }, { status: 400 });
	let body: { title: string; description?: string; status?: string; assigned_to?: string; due_date?: string };
	try {
		body = await event.request.json();
	} catch {
		return json({ error: 'Invalid body' }, { status: 400 });
	}
	if (!body.title?.trim()) return json({ error: 'title required' }, { status: 400 });

	const supabase = createClient(event);
	const { id, error } = await createTask(supabase, {
		project_id: projectId,
		title: body.title.trim(),
		description: body.description,
		status: body.status as import('$lib/db/types').TaskStatus | undefined,
		assigned_to: body.assigned_to,
		due_date: body.due_date || undefined
	});
	if (error) return json({ error: 'Failed to create task' }, { status: 500 });
	await logActivity(supabase, {
		project_id: projectId,
		action_type: 'created',
		entity_type: 'task',
		entity_id: id ?? undefined,
		details: { title: body.title }
	});
	return json({ id });
};
