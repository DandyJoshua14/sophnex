import { createClient } from '$lib/supabase/server';
import { updateProjectStaff, removeProjectStaff } from '$lib/db/projectStaff';
import { logActivity } from '$lib/db/activityLogs';
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

export const PATCH: RequestHandler = async (event) => {
	const projectId = event.params.id;
	const assignmentId = event.params.assignmentId;
	if (!projectId || !assignmentId) return json({ error: 'Missing id' }, { status: 400 });
	let body: { role?: string; hourly_rate?: number };
	try {
		body = await event.request.json();
	} catch {
		return json({ error: 'Invalid body' }, { status: 400 });
	}

	const supabase = createClient(event);
	const { error } = await updateProjectStaff(supabase, assignmentId, {
		role: body.role,
		hourly_rate: body.hourly_rate
	});
	if (error) return json({ error: 'Failed to update' }, { status: 500 });
	await logActivity(supabase, {
		project_id: projectId,
		action_type: 'updated',
		entity_type: 'project_staff',
		entity_id: assignmentId,
		details: body
	});
	return json({ ok: true });
};

export const DELETE: RequestHandler = async (event) => {
	const projectId = event.params.id;
	const assignmentId = event.params.assignmentId;
	if (!projectId || !assignmentId) return json({ error: 'Missing id' }, { status: 400 });

	const supabase = createClient(event);
	const { error } = await removeProjectStaff(supabase, assignmentId);
	if (error) return json({ error: 'Failed to remove' }, { status: 500 });
	await logActivity(supabase, {
		project_id: projectId,
		action_type: 'deleted',
		entity_type: 'project_staff',
		entity_id: assignmentId
	});
	return json({ ok: true });
};
