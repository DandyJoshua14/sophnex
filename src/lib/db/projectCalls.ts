import type { SupabaseClient } from '@supabase/supabase-js';
import type { ProjectCallRecord } from '$lib/db/types';

export async function getProjectCalls(client: SupabaseClient, projectId: string): Promise<ProjectCallRecord[]> {
	const { data, error } = await client
		.from('project_calls')
		.select('*')
		.eq('project_id', projectId)
		.order('call_date', { ascending: true })
		.order('call_time', { ascending: true });
	if (error) throw error;
	return (data ?? []) as ProjectCallRecord[];
}

export async function scheduleProjectCall(
	client: SupabaseClient,
	row: {
		project_id: string;
		call_date: string;
		call_time: string;
		duration_minutes?: number | null;
		scheduled_by?: string | null;
		agenda?: string | null;
		meeting_link?: string | null;
		client_phone?: string | null;
		status?: string | null;
	}
): Promise<{ id?: string; error: unknown }> {
	const { data, error } = await client
		.from('project_calls')
		.insert({
			project_id: row.project_id,
			call_date: row.call_date,
			call_time: row.call_time,
			duration_minutes: row.duration_minutes ?? 60,
			scheduled_by: row.scheduled_by ?? null,
			agenda: row.agenda ?? null,
			meeting_link: row.meeting_link ?? null,
			client_phone: row.client_phone ?? null,
			status: row.status ?? 'scheduled'
		})
		.select('id')
		.single();
	if (error) return { error };
	return { id: data?.id, error: null };
}

export async function deleteProjectCall(client: SupabaseClient, id: string): Promise<{ error: unknown }> {
	const { error } = await client.from('project_calls').delete().eq('id', id);
	return { error: error ?? null };
}
