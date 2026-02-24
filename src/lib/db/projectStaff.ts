import type { SupabaseClient } from '@supabase/supabase-js';
import type { ProjectStaffRecord } from '$lib/db/types';

export interface ProjectStaffWithStaff extends ProjectStaffRecord {
	staff?: { id: string; full_name: string | null; email: string | null } | null;
}

export async function getProjectStaff(
	client: SupabaseClient,
	projectId: string
): Promise<ProjectStaffWithStaff[]> {
	const { data, error } = await client
		.from('project_staff')
		.select('*')
		.eq('project_id', projectId)
		.order('created_at', { ascending: true });
	if (error) throw error;
	const list = (data ?? []) as ProjectStaffRecord[];
	if (list.length === 0) return [];
	const staffIds = [...new Set(list.map((p) => p.staff_id))];
	const { data: staffRows } = await client.from('staff').select('id, full_name, email').in('id', staffIds);
	const staffMap = new Map((staffRows ?? []).map((s: { id: string; full_name: string | null; email: string | null }) => [s.id, s]));
	return list.map((p) => ({ ...p, staff: staffMap.get(p.staff_id) ?? null }));
}

export async function addProjectStaff(
	client: SupabaseClient,
	row: { project_id: string; staff_id: string; role?: string; hourly_rate?: number }
): Promise<{ id?: string; error: unknown }> {
	const { data, error } = await client
		.from('project_staff')
		.insert({
			project_id: row.project_id,
			staff_id: row.staff_id,
			role: row.role ?? null,
			hourly_rate: row.hourly_rate ?? null
		})
		.select('id')
		.single();
	if (error) return { error };
	return { id: data?.id, error: null };
}

export async function updateProjectStaff(
	client: SupabaseClient,
	id: string,
	row: { role?: string; hourly_rate?: number }
): Promise<{ error: unknown }> {
	const { error } = await client.from('project_staff').update(row).eq('id', id);
	return { error: error ?? null };
}

export async function removeProjectStaff(client: SupabaseClient, id: string): Promise<{ error: unknown }> {
	const { error } = await client.from('project_staff').delete().eq('id', id);
	return { error: error ?? null };
}
