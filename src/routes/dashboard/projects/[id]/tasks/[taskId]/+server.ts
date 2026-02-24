import { createClient } from '$lib/supabase/server';
import { updateTask, deleteTask } from '$lib/db/tasks';
import { logActivity } from '$lib/db/activityLogs';
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

export const PATCH: RequestHandler = async (event) => {
	const projectId = event.params.id;
	const taskId = event.params.taskId;
	if (!projectId || !taskId) return json({ error: 'Missing id' }, { status: 400 });
	let body: { title?: string; description?: string; status?: string; assigned_to?: string; due_date?: string };
	try {
		body = await event.request.json();
	} catch {
		return json({ error: 'Invalid body' }, { status: 400 });
	}

	const supabase = createClient(event);
	const { error } = await updateTask(supabase, taskId, {
		title: body.title,
		description: body.description,
		status: body.status as import('$lib/db/types').TaskStatus | undefined,
		assigned_to: body.assigned_to,
		due_date: body.due_date
	});
	if (error) return json({ error: 'Failed to update' }, { status: 500 });
	await logActivity(supabase, {
		project_id: projectId,
		action_type: 'updated',
		entity_type: 'task',
		entity_id: taskId,
		details: body
	});
	return json({ ok: true });
};

export const DELETE: RequestHandler = async (event) => {
	const projectId = event.params.id;
	const taskId = event.params.taskId;
	if (!projectId || !taskId) return json({ error: 'Missing id' }, { status: 400 });

	const supabase = createClient(event);
	const { error } = await deleteTask(supabase, taskId);
	if (error) return json({ error: 'Failed to delete' }, { status: 500 });
	await logActivity(supabase, {
		project_id: projectId,
		action_type: 'deleted',
		entity_type: 'task',
		entity_id: taskId
	});
	return json({ ok: true });
};
