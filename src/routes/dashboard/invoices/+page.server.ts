import { createAdminClient } from '$lib/supabase/server';
import { getInvoices, reconcileInvoiceStatus } from '$lib/invoice/db';
import { getTotalPaidByInvoiceIds } from '$lib/db/payments';
import { getUserMemberships, resolveActiveOrgId } from '$lib/organisations/orgs';
import { friendlyError } from '$lib/ui/friendly-error';
import type { RequestEvent } from '@sveltejs/kit';

export async function load(event: RequestEvent) {
	// Admin client + explicit org filter (same pattern as terminals/profile/
	// brandkit): scoping must not depend on RLS over organisation_members
	// resolving correctly through the session client.
	const supabase = createAdminClient();
	const url = event.url;
	const page = Math.max(1, parseInt(url.searchParams.get('page') ?? '1', 10));
	const limit = 20;
	const offset = (page - 1) * limit;
	const status = url.searchParams.get('status') as 'unpaid' | 'draft' | 'sent' | 'paid' | null;
	const search = url.searchParams.get('q') ?? '';
	const sortBy = (url.searchParams.get('sort') ?? 'date_created') as
		| 'date_created'
		| 'total_amount';
	const sortDir = (url.searchParams.get('dir') ?? 'desc') as 'asc' | 'desc';

	try {
		// Org scope: active org plus legacy untagged rows. Users without an
		// organisation only see untagged rows.
		let orgId: string | null = null;
		try {
			const user = event.locals.user;
			if (user) {
				const memberships = await getUserMemberships(supabase, user.id);
				orgId = resolveActiveOrgId(event.cookies.get('active_org'), memberships as never);
			}
		} catch (e) {
			console.error('Failed to resolve invoice scope:', e);
		}
		const { data: invoices, total } = await getInvoices(supabase, {
			limit,
			offset,
			status: status ?? undefined,
			search: search || undefined,
			sortBy,
			sortDir,
			orgId
		});

		const ids = (invoices ?? []).map((inv) => inv.id);
		const totalPaidMap = ids.length > 0 ? await getTotalPaidByInvoiceIds(supabase, ids) : {};

		// Auto-mark as paid when sum of payments >= invoice total
		for (const inv of invoices ?? []) {
			const total_amount = Number(inv.total_amount ?? 0);
			const total_paid = totalPaidMap[inv.id] ?? 0;
			await reconcileInvoiceStatus(supabase, inv.id, total_paid, total_amount, inv.status);
		}

		const invoicesWithPaid = (invoices ?? []).map((inv) => {
			const total_amount = Number(inv.total_amount ?? 0);
			const total_paid = totalPaidMap[inv.id] ?? 0;
			const remaining = Math.round((total_amount - total_paid) * 100) / 100;
			const status =
				total_paid >= total_amount && total_amount > 0
					? inv.status === 'paid'
						? inv.status
						: 'paid'
					: inv.status;
			return { ...inv, status, total_paid, remaining };
		});

		return {
			invoices: invoicesWithPaid,
			total,
			page,
			limit,
			totalPages: Math.ceil(total / limit) || 1,
			status,
			search,
			sortBy,
			sortDir,
			loadError: null as string | null
		};
	} catch (e) {
		console.error('Failed to load invoices:', e);
		return {
			revenue: 0,
			outstanding: 0,
			activeProjects: 0,
			staffCount: 0,
			recentInvoices: [],
			recentPayments: [],
			invoices: [],
			total: 0,
			page,
			limit,
			totalPages: 1,
			status,
			search,
			sortBy,
			sortDir,
			loadError: friendlyError(e, 'Could not load invoices. Check your connection and try again.')
		};
	}
}
