import type { SupabaseClient } from '@supabase/supabase-js';
import type { ProjectFinancialSummary } from '$lib/db/types';

export async function getProjectFinancialSummary(
	client: SupabaseClient,
	projectId: string
): Promise<ProjectFinancialSummary | null> {
	const { data, error } = await client
		.from('project_financial_summary')
		.select('*')
		.eq('project_id', projectId)
		.single();
	if (error?.code === 'PGRST116') return null;
	if (error) throw error;
	return data as ProjectFinancialSummary;
}
