import type { SupabaseClient } from '@supabase/supabase-js';
import type { TaskRecord, TaskStatus } from '$lib/db/types';

export interface TaskWithAssignee extends TaskRecord {
	assignee?: { id: string; full_name: string | null } | null;
}

export async function getProjectTasks(
	client: SupabaseClient,
	projectId: string,
	opts: { status?: TaskStatus; assigned_to?: string } = {}
): Promise<TaskWithAssignee[]> {
	let q = client
		.from('tasks')
		.select('*')
		.eq('project_id', projectId)
		.order('due_date', { ascending: true, nullsFirst: false });
	if (opts.status) q = q.eq('status', opts.status);
	if (opts.assigned_to) q = q.eq('assigned_to', opts.assigned_to);
	const { data, error } = await q;
	if (error) throw error;
	const list = (data ?? []) as TaskRecord[];
	if (list.length === 0) return [];
	const assigneeIds = [...new Set(list.map((t) => t.assigned_to).filter(Boolean) as string[])];
	const { data: staffRows } = await client.from('staff').select('id, full_name').in('id', assigneeIds);
	const staffMap = new Map((staffRows ?? []).map((s: { id: string; full_name: string | null }) => [s.id, s]));
	return list.map((t) => ({ ...t, assignee: t.assigned_to ? staffMap.get(t.assigned_to) ?? null : null }));
}

export async function getTaskById(client: SupabaseClient, id: string): Promise<TaskWithAssignee | null> {
	const { data, error } = await client.from('tasks').select('*').eq('id', id).single();
	if (error?.code === 'PGRST116') return null;
	if (error) throw error;
	const t = data as TaskRecord;
	if (!t.assigned_to) return { ...t, assignee: null };
	const { data: staff } = await client.from('staff').select('id, full_name').eq('id', t.assigned_to).single();
	return { ...t, assignee: staff ?? null };
}

export async function createTask(
	client: SupabaseClient,
	row: { project_id: string; title: string; description?: string; status?: TaskStatus; assigned_to?: string; due_date?: string }
): Promise<{ id?: string; error: unknown }> {
	const { data, error } = await client
		.from('tasks')
		.insert({
			project_id: row.project_id,
			title: row.title,
			description: row.description ?? null,
			status: row.status ?? 'todo',
			assigned_to: row.assigned_to ?? null,
			due_date: row.due_date ?? null
		})
		.select('id')
		.single();
	if (error) return { error };
	return { id: data?.id, error: null };
}

export async function updateTask(
	client: SupabaseClient,
	id: string,
	row: Partial<Pick<TaskRecord, 'title' | 'description' | 'status' | 'assigned_to' | 'due_date'>>
): Promise<{ error: unknown }> {
	const { error } = await client.from('tasks').update({ ...row, updated_at: new Date().toISOString() }).eq('id', id);
	return { error: error ?? null };
}

export async function deleteTask(client: SupabaseClient, id: string): Promise<{ error: unknown }> {
	const { error } = await client.from('tasks').delete().eq('id', id);
	return { error: error ?? null };
}
