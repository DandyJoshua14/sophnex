import type { RequestEvent } from './$types';
import { requireOrgContext } from '$lib/organisations/server';

export async function load(event: RequestEvent) {
	const { admin, orgId } = await requireOrgContext(event);
	if (!orgId) return { sales: [], branches: [], orgId: null };

	const sixtyDaysAgo = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString();
	const [{ data: sales }, { data: branches }] = await Promise.all([
		admin
			.from('sales')
			.select('id, branch_id, total, payment_method, status, sold_at')
			.eq('org_id', orgId)
			.gte('sold_at', sixtyDaysAgo)
			.order('sold_at', { ascending: true })
			.limit(1000),
		admin.from('branches').select('id, name').eq('org_id', orgId).order('name')
	]);

	const branchName = new Map((branches ?? []).map((b) => [b.id, b.name]));
	return {
		orgId,
		branches: branches ?? [],
		sales: (sales ?? []).map((s) => ({
			...s,
			total: Number(s.total ?? 0),
			branch_name: (s.branch_id && branchName.get(s.branch_id)) || 'No shop'
		}))
	};
}
