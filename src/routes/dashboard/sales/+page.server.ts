import { fail } from '@sveltejs/kit';
import type { Actions, RequestEvent } from './$types';
import { requireOrgContext } from '$lib/organisations/server';
import { canWrite } from '$lib/organisations/roles';
import { friendlyError } from '$lib/ui/friendly-error';

const METHODS = ['cash', 'card', 'transfer'] as const;
const STATUSES = ['completed', 'pending', 'refunded'] as const;

export async function load(event: RequestEvent) {
	const { admin, orgId } = await requireOrgContext(event);
	if (!orgId) return { sales: [], branches: [], orgId: null, todayTotal: 0, todayCount: 0 };

	const today = new Date().toISOString().slice(0, 10);
	const [{ data: sales }, { data: branches }, { data: todaySales }] = await Promise.all([
		admin
			.from('sales')
			.select('id, branch_id, cashier_name, total, payment_method, status, sold_at')
			.eq('org_id', orgId)
			.order('sold_at', { ascending: false })
			.limit(100),
		admin.from('branches').select('id, name').eq('org_id', orgId).order('name'),
		admin.from('sales').select('total').eq('org_id', orgId).gte('sold_at', `${today}T00:00:00`)
	]);

	const branchName = new Map((branches ?? []).map((b) => [b.id, b.name]));
	return {
		orgId,
		branches: branches ?? [],
		sales: (sales ?? []).map((s) => ({
			...s,
			branch_name: (s.branch_id && branchName.get(s.branch_id)) || '—'
		})),
		todayTotal: (todaySales ?? []).reduce((sum, s) => sum + Number(s.total ?? 0), 0),
		todayCount: (todaySales ?? []).length
	};
}

export const actions: Actions = {
	record: async (event) => {
		const { admin, orgId, role, user } = await requireOrgContext(event);
		if (!orgId || !canWrite(role)) return fail(403, { error: 'Your role cannot record sales.' });
		const formData = await event.request.formData();
		const branch_id = String(formData.get('branch_id') ?? '') || null;
		const total = Number(formData.get('total') ?? 0);
		const payment_method = String(formData.get('payment_method') ?? 'cash');
		const status = String(formData.get('status') ?? 'completed');
		const cashier_name = String(formData.get('cashier_name') ?? '').trim() || null;
		if (!(total > 0)) return fail(400, { error: 'Enter a valid sale amount.' });
		if (!(METHODS as readonly string[]).includes(payment_method))
			return fail(400, { error: 'Invalid payment method.' });
		if (!(STATUSES as readonly string[]).includes(status))
			return fail(400, { error: 'Invalid status.' });

		const { error } = await admin.from('sales').insert({
			org_id: orgId,
			branch_id,
			cashier_name,
			total,
			payment_method,
			status,
			created_by: user.id
		});
		if (error) return fail(400, { error: friendlyError(error) });
		return { success: 'Sale recorded.' };
	},
	void: async (event) => {
		const { admin, orgId, role } = await requireOrgContext(event);
		if (!orgId || !canWrite(role)) return fail(403, { error: 'Your role cannot void sales.' });
		const formData = await event.request.formData();
		const id = String(formData.get('id') ?? '');
		const { error } = await admin.from('sales').delete().eq('id', id).eq('org_id', orgId);
		if (error) return fail(400, { error: friendlyError(error) });
		return { success: 'Sale voided.' };
	}
};
