import { createClient } from '$lib/supabase/server';
import { getInvoices } from '$lib/invoice/db';
import { getPayments } from '$lib/db/payments';
import { getProjects } from '$lib/db/projects';
import { getStaff } from '$lib/db/staff';
import type { RequestEvent } from '@sveltejs/kit';
import type { ProjectRecord } from '$lib/db/types';

export async function load(event: RequestEvent) {
	const supabase = createClient(event);

	try {
		const [invoicesRes, paymentsRes, projectsRes, staffRes, paidSumRes, allPaymentsRes, allInvoicesRes] = await Promise.all([
			getInvoices(supabase, { limit: 5, sortBy: 'date_created', sortDir: 'desc' }),
			getPayments(supabase, { limit: 5 }),
			getProjects(supabase, { limit: 100 }),
			getStaff(supabase, { limit: 100 }),
			supabase.from('invoices').select('total_amount').eq('status', 'paid'),
			supabase.from('payments').select('amount'),
			supabase.from('invoices').select('total_amount')
		]);

		const paidRows = (paidSumRes.data ?? []) as Array<{ total_amount: number | null }>;
		const paymentRows = (allPaymentsRes.data ?? []) as Array<{ amount: number | null }>;
		const invoiceRows = (allInvoicesRes.data ?? []) as Array<{ total_amount: number | null }>;
		const totalRevenue = paidRows.reduce((a, r) => a + Number(r.total_amount ?? 0), 0);
		const totalPaymentsSum = paymentRows.reduce((a, r) => a + Number(r.amount ?? 0), 0);
		const invoicesTotal = invoiceRows.reduce((a, r) => a + Number(r.total_amount ?? 0), 0);
		const outstanding = Math.max(0, Math.round((invoicesTotal - totalPaymentsSum) * 100) / 100);
		const activeProjects = (projectsRes.data ?? []).filter((p: ProjectRecord) => p.status === 'ongoing').length;

		return {
			revenue: Math.round(totalRevenue * 100) / 100,
			outstanding: Math.round(outstanding * 100) / 100,
			activeProjects,
			staffCount: staffRes.total,
			recentInvoices: invoicesRes.data ?? [],
			recentPayments: paymentsRes.data ?? []
		};
	} catch (e) {
		console.error(e);
		return {
			revenue: 0,
			outstanding: 0,
			activeProjects: 0,
			staffCount: 0,
			recentInvoices: [],
			recentPayments: []
		};
	}
}
