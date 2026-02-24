import type { SupabaseClient } from '@supabase/supabase-js';
import type { ProjectCallRecord } from '$lib/db/types';

export async function getProjectCalls(client: SupabaseClient, projectId: string): Promise<ProjectCallRecord[]> {
	const { data, error } = await client
		.from('project_calls')
		.select('*')
		.eq('project_id', projectId)
		.order('scheduled_at', { ascending: true });
	if (error) throw error;
	return (data ?? []) as ProjectCallRecord[];
}

export async function scheduleProjectCall(
	client: SupabaseClient,
	row: { project_id: string; scheduled_at: string; agenda?: string; meeting_link?: string; client_phone?: string }
): Promise<{ id?: string; error: unknown }> {
	const { data, error } = await client
		.from('project_calls')
		.insert({
			project_id: row.project_id,
			scheduled_at: row.scheduled_at,
			agenda: row.agenda ?? null,
			meeting_link: row.meeting_link ?? null,
			client_phone: row.client_phone ?? null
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
