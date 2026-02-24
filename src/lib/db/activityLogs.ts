import type { SupabaseClient } from '@supabase/supabase-js';
import type { ActivityLogRecord } from '$lib/db/types';

export async function getProjectActivityLogs(
	client: SupabaseClient,
	projectId: string,
	opts: { limit?: number } = {}
): Promise<ActivityLogRecord[]> {
	const limit = opts.limit ?? 50;
	const { data, error } = await client
		.from('activity_logs')
		.select('*')
		.eq('project_id', projectId)
		.order('created_at', { ascending: false })
		.limit(limit);
	if (error) throw error;
	return (data ?? []) as ActivityLogRecord[];
}

export async function logActivity(
	client: SupabaseClient,
	row: {
		project_id: string;
		action_type: string;
		entity_type: string;
		entity_id?: string | null;
		details?: Record<string, unknown> | null;
	}
): Promise<{ error: unknown }> {
	const { error } = await client.from('activity_logs').insert({
		project_id: row.project_id,
		action_type: row.action_type,
		entity_type: row.entity_type,
		entity_id: row.entity_id ?? null,
		details: row.details ?? null
	});
	return { error: error ?? null };
}
