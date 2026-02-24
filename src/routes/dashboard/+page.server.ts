import { createClient } from '$lib/supabase/server';
import { getInvoices } from '$lib/invoice/db';
import { getPayments } from '$lib/db/payments';
import { getProjects } from '$lib/db/projects';
import { getStaff } from '$lib/db/staff';
import type { RequestEvent } from '@sveltejs/kit';

export async function load(event: RequestEvent) {
	const supabase = createClient(event);

	let invoicesRes: { data: unknown[] }; let paymentsRes: { data: unknown[] }; let projectsRes: { data: unknown[]; total: number }; let staffRes: { data: unknown[]; total: number };
	let paidSumRes: { data: unknown[] }; let allPaymentsRes: { data: unknown[] }; let allInvoicesRes: { data: unknown[] };

	try {
		[invoicesRes, paymentsRes, projectsRes, staffRes, paidSumRes, allPaymentsRes, allInvoicesRes] = await Promise.all([
		getInvoices(supabase, { limit: 5, sortBy: 'date_created', sortDir: 'desc' }),
		getPayments(supabase, { limit: 5 }),
		getProjects(supabase, { limit: 100 }),
		getStaff(supabase, { limit: 100 }),
		supabase.from('invoices').select('total_amount').eq('status', 'paid'),
		supabase.from('payments').select('amount'),
		supabase.from('invoices').select('total_amount')
	]);

	const totalRevenue = (paidSumRes.data ?? []).reduce((a: number, r: { total_amount: number }) => a + Number(r.total_amount ?? 0), 0);
	const totalPaymentsSum = (allPaymentsRes.data ?? []).reduce((a: number, r: { amount: number }) => a + Number(r.amount ?? 0), 0);
	const invoicesTotal = (allInvoicesRes.data ?? []).reduce((a: number, r: { total_amount?: number | null }) => a + Number(r.total_amount ?? 0), 0);
	const outstanding = Math.max(0, Math.round((invoicesTotal - totalPaymentsSum) * 100) / 100);
	const activeProjects = (projectsRes.data ?? []).filter((p: { status: string | null }) => p.status === 'ongoing').length;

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
