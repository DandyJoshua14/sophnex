import type { SupabaseClient } from '@supabase/supabase-js';
import type { ProjectRecord, ProjectStatus } from '$lib/db/types';

export async function getProjects(
	client: SupabaseClient,
	opts: { limit?: number; offset?: number; status?: ProjectStatus } = {}
): Promise<{ data: ProjectRecord[]; total: number }> {
	const { limit = 50, offset = 0, status } = opts;
	let q = client.from('projects').select('*', { count: 'exact', head: false });
	if (status) q = q.eq('status', status);
	const { data, error, count } = await q.order('created_at', { ascending: false }).range(offset, offset + limit - 1);
	if (error) throw error;
	return { data: (data ?? []) as ProjectRecord[], total: count ?? 0 };
}

export async function getProjectById(client: SupabaseClient, id: string): Promise<ProjectRecord | null> {
	const { data, error } = await client.from('projects').select('*').eq('id', id).single();
	if (error?.code === 'PGRST116') return null;
	if (error) throw error;
	return data as ProjectRecord;
}

export async function insertProject(
	client: SupabaseClient,
	row: Partial<ProjectRecord>
): Promise<{ id?: string; error: unknown }> {
	const { data, error } = await client.from('projects').insert({
		name: row.name ?? null,
		client_name: row.client_name ?? null,
		description: row.description ?? null,
		status: row.status ?? 'planning',
		budget: row.budget ?? null,
		amount_spent: row.amount_spent ?? 0,
		start_date: row.start_date ?? null,
		due_date: row.due_date ?? null
	}).select('id').single();
	if (error) return { error };
	return { id: data?.id, error: null };
}

export async function updateProject(client: SupabaseClient, id: string, row: Partial<ProjectRecord>): Promise<{ error: unknown }> {
	const { error } = await client.from('projects').update(row).eq('id', id);
	return { error: error ?? null };
}
