import type { SupabaseClient } from '@supabase/supabase-js';
import type { StaffRecord, StaffStatus } from '$lib/db/types';

export async function getStaff(
	client: SupabaseClient,
	opts: {
		limit?: number;
		offset?: number;
		role?: string;
		status?: StaffStatus;
		search?: string;
		orgId?: string | null;
	} = {}
): Promise<{ data: StaffRecord[]; total: number }> {
	const { limit = 50, offset = 0, role, status, search, orgId } = opts;
	let q = client.from('staff').select('*', { count: 'exact', head: false });
	if (orgId) q = q.or(`org_id.eq.${orgId},org_id.is.null`);
	else q = q.is('org_id', null);
	if (role) q = q.eq('role', role);
	if (status) q = q.eq('status', status);
	if (search?.trim()) q = q.ilike('full_name', `%${search.trim()}%`);
	const { data, error, count } = await q
		.order('full_name', { ascending: true })
		.range(offset, offset + limit - 1);
	if (error) throw error;
	return { data: (data ?? []) as StaffRecord[], total: count ?? 0 };
}

export async function getStaffById(
	client: SupabaseClient,
	id: string
): Promise<StaffRecord | null> {
	const { data, error } = await client.from('staff').select('*').eq('id', id).single();
	if (error?.code === 'PGRST116') return null;
	if (error) throw error;
	return data as StaffRecord;
}

export async function insertStaff(
	client: SupabaseClient,
	row: Partial<StaffRecord> & { org_id?: string | null; branch_id?: string | null }
): Promise<{ id?: string; error: unknown }> {
	const { data, error } = await client
		.from('staff')
		.insert({
			full_name: row.full_name ?? null,
			role: row.role ?? null,
			email: row.email ?? null,
			phone: row.phone ?? null,
			whatsapp_number: row.whatsapp_number ?? null,
			salary: row.salary ?? null,
			employment_type: row.employment_type ?? null,
			status: row.status ?? 'active',
			org_id: row.org_id ?? null,
			branch_id: row.branch_id ?? null
		})
		.select('id')
		.single();
	if (error) return { error };
	return { id: data?.id, error: null };
}

export async function updateStaff(
	client: SupabaseClient,
	id: string,
	row: Partial<StaffRecord> & { branch_id?: string | null }
): Promise<{ error: unknown }> {
	const { error } = await client.from('staff').update(row).eq('id', id);
	return { error: error ?? null };
}

/** Branch ids assigned to a staff member via the junction table. */
export async function getStaffBranchIds(
	client: SupabaseClient,
	staffId: string
): Promise<string[]> {
	const { data } = await client.from('staff_branches').select('branch_id').eq('staff_id', staffId);
	return ((data ?? []) as { branch_id?: string | null }[])
		.map((r) => r.branch_id)
		.filter((b): b is string => !!b);
}

/** Replace a staff member's junction assignments (primary branch_id untouched). */
export async function setStaffBranches(
	client: SupabaseClient,
	staffId: string,
	branchIds: string[]
): Promise<{ error: unknown }> {
	const { error: delError } = await client.from('staff_branches').delete().eq('staff_id', staffId);
	if (delError) return { error: delError };
	if (branchIds.length === 0) return { error: null };
	const { error } = await client
		.from('staff_branches')
		.insert(branchIds.map((branch_id) => ({ staff_id: staffId, branch_id })));
	return { error: error ?? null };
}
