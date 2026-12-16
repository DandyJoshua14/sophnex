import { createAdminClient } from '$lib/supabase/server';
import { getInvoice } from '$lib/invoice/db';
import { getTotalPaidForInvoice } from '$lib/db/payments';
import { getUserMemberships, resolveActiveOrgId } from '$lib/organisations/orgs';
import { isValidInvoiceId } from '$lib/invoice/invoiceId';
import type { RequestEvent } from '@sveltejs/kit';

export async function load(event: RequestEvent) {
	const id = event.params.id;
	if (!id || !isValidInvoiceId(id)) {
		return {
			invoice: null,
			notFound: true,
			invoiceId: id ?? '',
			totalPaid: 0,
			org: null,
			accountDetails: null,
			loggedIn: !!event.locals.user
		};
	}
	// Public share links stay public (no sign-in): the admin client reads any
	// invoice, but drafts are never exposed — only sent/paid/unpaid invoices.
	const admin = createAdminClient();
	let invoice = null;
	let totalPaid = 0;
	try {
		invoice = await getInvoice(admin, id);
		if (invoice && invoice.status === 'draft') invoice = null;
		if (invoice) totalPaid = await getTotalPaidForInvoice(admin, id);
	} catch (e) {
		console.error(e);
	}
	// Branding follows the invoice's organisation; for legacy untagged
	// invoices fall back to the signed-in viewer's active org.
	let orgId = (invoice as { org_id?: string | null } | null)?.org_id ?? null;
	if (!orgId && event.locals.user) {
		try {
			const memberships = await getUserMemberships(admin, event.locals.user.id);
			orgId = resolveActiveOrgId(event.cookies.get('active_org'), memberships as never);
		} catch {
			/* public rendering still works, just unbranded */
		}
	}
	type OrgRow = {
		name: string | null;
		logo_url: string | null;
		bank_name?: string | null;
		bank_account_number?: string | null;
		bank_account_name?: string | null;
	};
	let org: OrgRow | null = null;
	if (orgId) {
		const { data } = await admin
			.from('organisations')
			.select('name, logo_url, bank_name, bank_account_number, bank_account_name')
			.eq('id', orgId)
			.maybeSingle();
		org = (data as OrgRow | null) ?? null;
	}

	// Payment account for this invoice: the assigned virtual terminal's
	// Paystack dedicated account number first, else the org's bank details.
	let accountDetails: {
		bankName: string | null;
		accountNumber: string;
		accountName: string | null;
	} | null = null;
	const vtId =
		(invoice as { virtual_terminal_id?: string | null } | null)?.virtual_terminal_id ?? null;
	if (vtId) {
		const { data: vt } = await admin
			.from('terminals')
			.select('kind, virtual_account_number, virtual_account_name, virtual_bank')
			.eq('id', vtId)
			.maybeSingle();
		const t = vt as {
			kind?: string | null;
			virtual_account_number?: string | null;
			virtual_account_name?: string | null;
			virtual_bank?: string | null;
		} | null;
		if (t && t.kind === 'virtual' && t.virtual_account_number) {
			accountDetails = {
				bankName: t.virtual_bank ?? null,
				accountNumber: t.virtual_account_number,
				accountName: t.virtual_account_name ?? null
			};
		}
	}
	if (!accountDetails && org?.bank_account_number) {
		accountDetails = {
			bankName: org.bank_name ?? null,
			accountNumber: org.bank_account_number,
			accountName: org.bank_account_name ?? null
		};
	}

	return {
		invoice,
		notFound: !invoice,
		invoiceId: id,
		totalPaid,
		org,
		accountDetails,
		// Active session (hooks populated locals.user) gates the Edit button.
		loggedIn: !!event.locals.user
	};
}
