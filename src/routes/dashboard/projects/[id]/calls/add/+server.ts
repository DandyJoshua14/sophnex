import { createClient } from '$lib/supabase/server';
import { scheduleProjectCall } from '$lib/db/projectCalls';
import { logActivity } from '$lib/db/activityLogs';
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async (event) => {
	const projectId = event.params.id;
	if (!projectId) return json({ error: 'Missing project id' }, { status: 400 });
	let body: { scheduled_at: string; agenda?: string; meeting_link?: string; client_phone?: string };
	try {
		body = await event.request.json();
	} catch {
		return json({ error: 'Invalid body' }, { status: 400 });
	}
	if (!body.scheduled_at) return json({ error: 'scheduled_at required' }, { status: 400 });

	const supabase = createClient(event);
	const scheduledAt = body.scheduled_at?.trim();
	if (!scheduledAt) return json({ error: 'Date and time are required' }, { status: 400 });
	const parsed = new Date(scheduledAt);
	if (isNaN(parsed.getTime())) return json({ error: 'Invalid date or time format' }, { status: 400 });

	const { id, error } = await scheduleProjectCall(supabase, {
		project_id: projectId,
		scheduled_at: parsed.toISOString(),
		agenda: body.agenda,
		meeting_link: body.meeting_link,
		client_phone: body.client_phone
	});
	if (error) {
		const message = error instanceof Error ? error.message : String(error);
		return json({ error: message || 'Failed to schedule call' }, { status: 500 });
	}
	await logActivity(supabase, {
		project_id: projectId,
		action_type: 'created',
		entity_type: 'project_call',
		entity_id: id ?? undefined,
		details: { scheduled_at: body.scheduled_at }
	});
	return json({ id });
};
