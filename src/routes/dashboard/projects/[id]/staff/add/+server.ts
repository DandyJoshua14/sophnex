import { createClient } from '$lib/supabase/server';
import { addProjectStaff } from '$lib/db/projectStaff';
import { logActivity } from '$lib/db/activityLogs';
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async (event) => {
	const projectId = event.params.id;
	if (!projectId) return json({ error: 'Missing project id' }, { status: 400 });
	let body: { staff_id: string; role?: string; hourly_rate?: number };
	try {
		body = await event.request.json();
	} catch {
		return json({ error: 'Invalid body' }, { status: 400 });
	}
	if (!body.staff_id) return json({ error: 'staff_id required' }, { status: 400 });

	const supabase = createClient(event);
	const { id, error } = await addProjectStaff(supabase, {
		project_id: projectId,
		staff_id: body.staff_id,
		role: body.role,
		hourly_rate: body.hourly_rate
	});
	if (error) return json({ error: 'Failed to add staff' }, { status: 500 });
	await logActivity(supabase, {
		project_id: projectId,
		action_type: 'created',
		entity_type: 'project_staff',
		entity_id: id ?? undefined,
		details: { staff_id: body.staff_id, role: body.role }
	});
	return json({ id });
};
