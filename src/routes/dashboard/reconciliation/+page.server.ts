import { fail } from '@sveltejs/kit';
import type { Actions, RequestEvent } from './$types';
import { requireOrgContext } from '$lib/organisations/server';
import { canWrite } from '$lib/organisations/roles';
import { friendlyError } from '$lib/ui/friendly-error';

function todayStr(): string {
	return new Date().toISOString().slice(0, 10);
}

export async function load(event: RequestEvent) {
	const { admin, orgId } = await requireOrgContext(event);
	if (!orgId)
		return {
			branches: [],
			closures: [],
			summary: null,
			filters: { branch_id: '', date: todayStr() },
			orgId: null
		};

	const date = event.url.searchParams.get('date') || todayStr();
	let branch_id = event.url.searchParams.get('branch') || '';

	const { data: branches } = await admin
		.from('branches')
		.select('id, name')
		.eq('org_id', orgId)
		.order('name');
	if (!branch_id && branches?.length) branch_id = branches[0].id;

	let daySales: Array<{
		total: number | null;
		payment_method: string | null;
		status: string | null;
	}> = [];
	let closure: Record<string, unknown> | null = null;
	if (branch_id) {
		const [{ data: sales }, { data: closures }] = await Promise.all([
			admin
				.from('sales')
				.select('total, payment_method, status')
				.eq('org_id', orgId)
				.eq('branch_id', branch_id)
				.gte('sold_at', `${date}T00:00:00`)
				.lt('sold_at', `${date}T23:59:59.999`),
			admin
				.from('cash_closures')
				.select('*')
				.eq('org_id', orgId)
				.order('business_date', { ascending: false })
				.limit(20)
		]);
		daySales = (sales ?? []) as typeof daySales;
		closure =
			((closures ?? []).find(
				(c: any) => c.branch_id === branch_id && String(c.business_date).slice(0, 10) === date
			) as Record<string, unknown> | undefined) ?? null;
		return {
			orgId,
			branches: branches ?? [],
			closures: closures ?? [],
			filters: { branch_id, date },
			summary: {
				cash: daySales
					.filter((s) => s.status === 'completed' && s.payment_method === 'cash')
					.reduce((a, s) => a + Number(s.total ?? 0), 0),
				card: daySales
					.filter((s) => s.status === 'completed' && s.payment_method === 'card')
					.reduce((a, s) => a + Number(s.total ?? 0), 0),
				transfer: daySales
					.filter((s) => s.status === 'completed' && s.payment_method === 'transfer')
					.reduce((a, s) => a + Number(s.total ?? 0), 0),
				count: daySales.filter((s) => s.status === 'completed').length
			},
			closure
		};
	}

	const { data: closures } = await admin
		.from('cash_closures')
		.select('*')
		.eq('org_id', orgId)
		.order('business_date', { ascending: false })
		.limit(20);
	return {
		orgId,
		branches: branches ?? [],
		closures: closures ?? [],
		filters: { branch_id: '', date },
		summary: null,
		closure: null
	};
}

export const actions: Actions = {
	close: async (event) => {
		const { admin, orgId, role, user } = await requireOrgContext(event);
		if (!orgId || !canWrite(role)) return fail(403, { error: 'Your role cannot close cash.' });
		const formData = await event.request.formData();
		const branch_id = String(formData.get('branch_id') ?? '');
		const business_date = String(formData.get('business_date') ?? '');
		const counted_cash = Number(formData.get('counted_cash') ?? NaN);
		const note = String(formData.get('note') ?? '').trim() || null;
		if (!branch_id || !business_date || !(counted_cash >= 0)) {
			return fail(400, { error: 'Branch, date and a counted cash amount are required.' });
		}

		const { data: sales } = await admin
			.from('sales')
			.select('total')
			.eq('org_id', orgId)
			.eq('branch_id', branch_id)
			.eq('payment_method', 'cash')
			.eq('status', 'completed')
			.gte('sold_at', `${business_date}T00:00:00`)
			.lt('sold_at', `${business_date}T23:59:59.999`);
		const expected_cash = (sales ?? []).reduce((a, s: any) => a + Number(s.total ?? 0), 0);

		const { error } = await admin
			.from('cash_closures')
			.upsert(
				{
					org_id: orgId,
					branch_id,
					business_date,
					expected_cash,
					counted_cash,
					note,
					closed_by: user.id
				},
				{ onConflict: 'org_id,branch_id,business_date' }
			);
		if (error) return fail(400, { error: friendlyError(error) });
		return { success: 'Cash closed for the day.' };
	}
};
