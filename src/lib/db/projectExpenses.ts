import type { SupabaseClient } from '@supabase/supabase-js';
import type { ProjectExpenseRecord } from '$lib/db/types';

export async function getProjectExpenses(
	client: SupabaseClient,
	projectId: string,
	opts: { category?: string } = {}
): Promise<ProjectExpenseRecord[]> {
	let q = client
		.from('project_expenses')
		.select('*')
		.eq('project_id', projectId)
		.order('created_at', { ascending: false });
	if (opts.category) q = q.eq('category', opts.category);
	const { data, error } = await q;
	if (error) throw error;
	return (data ?? []) as ProjectExpenseRecord[];
}

export async function getProjectExpensesTotal(client: SupabaseClient, projectId: string): Promise<number> {
	const { data, error } = await client
		.from('project_expenses')
		.select('amount')
		.eq('project_id', projectId);
	if (error) throw error;
	const total = (data ?? []).reduce((sum: number, r: { amount: number }) => sum + Number(r.amount ?? 0), 0);
	return total;
}

export async function addProjectExpense(
	client: SupabaseClient,
	row: { project_id: string; amount: number; category?: string; description?: string; receipt_url?: string }
): Promise<{ id?: string; error: unknown }> {
	const { data, error } = await client
		.from('project_expenses')
		.insert({
			project_id: row.project_id,
			amount: row.amount,
			category: row.category ?? null,
			description: row.description ?? null,
			receipt_url: row.receipt_url ?? null
		})
		.select('id')
		.single();
	if (error) return { error };
	return { id: data?.id, error: null };
}

export async function deleteProjectExpense(client: SupabaseClient, id: string): Promise<{ error: unknown }> {
	const { error } = await client.from('project_expenses').delete().eq('id', id);
	return { error: error ?? null };
}
