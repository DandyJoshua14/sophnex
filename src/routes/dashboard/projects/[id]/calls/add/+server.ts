import { createClient } from '$lib/supabase/server';
import { scheduleProjectCall } from '$lib/db/projectCalls';
import { logActivity } from '$lib/db/activityLogs';
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async (event) => {
	const projectId = event.params.id;
	if (!projectId) return json({ error: 'Missing project id' }, { status: 400 });
	let body: {
		call_date?: string;
		call_time?: string;
		duration_minutes?: number;
		scheduled_by?: string;
		agenda?: string;
		meeting_link?: string;
		client_phone?: string;
	};
	try {
		body = await event.request.json();
	} catch {
		return json({ error: 'Invalid body' }, { status: 400 });
	}
	const call_date = body.call_date?.trim();
	const call_time = body.call_time?.trim();
	if (!call_date || !call_time) return json({ error: 'Call date and time are required' }, { status: 400 });
	// call_date: YYYY-MM-DD, call_time: HH:mm or HH:mm:ss
	const dateMatch = /^\d{4}-\d{2}-\d{2}$/.test(call_date);
	const timeMatch = /^\d{1,2}:\d{2}(:\d{2})?$/.test(call_time);
	if (!dateMatch || !timeMatch) return json({ error: 'Invalid date or time format. Use YYYY-MM-DD and HH:mm' }, { status: 400 });

	const supabase = createClient(event);
	const { id, error } = await scheduleProjectCall(supabase, {
		project_id: projectId,
		call_date,
		call_time: call_time.length === 5 ? call_time + ':00' : call_time,
		duration_minutes: body.duration_minutes ?? 60,
		scheduled_by: body.scheduled_by ?? null,
		agenda: body.agenda ?? null,
		meeting_link: body.meeting_link ?? null,
		client_phone: body.client_phone ?? null,
		status: 'scheduled'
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
		details: { call_date, call_time }
	});
	return json({ id });
};
