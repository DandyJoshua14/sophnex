import { createAdminClient, createClient } from '$lib/supabase/server';
import { getInvoice } from '$lib/invoice/db';
import { insertPayment, getTotalPaidForInvoice } from '$lib/db/payments';
import { updateInvoiceStatus } from '$lib/invoice/db';
import { getUserMemberships, resolveActiveOrgId, getRoleForOrg } from '$lib/organisations/orgs';
import { canWrite, canManageMembers, type OrgRole } from '$lib/organisations/roles';
import { getVisibleTerminals } from '$lib/db/terminals';
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

/** Validate an optional terminal choice: exists, org-scoped, active, visible to the caller. */
async function resolveTerminalId(
	admin: ReturnType<typeof createAdminClient>,
	args: {
		terminalId: string | null;
		branchId: string | null;
		orgId: string;
		role: OrgRole | null;
		userEmail: string;
	}
): Promise<{ terminalId?: string | null; error?: ReturnType<typeof json> }> {
	if (!args.terminalId) return { terminalId: null };
	const { data: terminal } = await admin
		.from('terminals')
		.select('id, org_id, branch_id, status')
		.eq('id', args.terminalId)
		.maybeSingle();
	const t = terminal as {
		id: string;
		org_id?: string | null;
		branch_id?: string | null;
		status?: string | null;
	} | null;
	if (!t || (t.org_id !== args.orgId && t.org_id !== null)) {
		return { error: json({ error: 'Unknown terminal.' }, { status: 400 }) };
	}
	if (t.status !== 'active') {
		return { error: json({ error: 'Terminal is not active.' }, { status: 400 }) };
	}
	if (args.branchId) {
		const { data: branch } = await admin
			.from('branches')
			.select('id')
			.eq('id', args.branchId)
			.eq('org_id', args.orgId)
			.maybeSingle();
		if (!branch) return { error: json({ error: 'Unknown shop.' }, { status: 400 }) };
		if (t.branch_id !== args.branchId) {
			return { error: json({ error: 'Terminal is not assigned to that shop.' }, { status: 400 }) };
		}
	}
	// Visibility rule: non-managers may only use their own shop's terminals.
	if (!canManageMembers(args.role)) {
		const visible = await getVisibleTerminals(admin, {
			orgId: args.orgId,
			role: args.role,
			userEmail: args.userEmail
		});
		if (!visible.some((v) => v.id === args.terminalId)) {
			return { error: json({ error: 'Terminal is not assigned to your shop.' }, { status: 403 }) };
		}
	}
	return { terminalId: args.terminalId };
}

export const POST: RequestHandler = async (event) => {
	let body: {
		payment_type?: string;
		invoice_id?: string;
		amount?: number;
		payment_method?: string;
		notes?: string;
		terminal_id?: string;
		branch_id?: string;
	};
	try {
		body = await event.request.json();
	} catch {
		return json({ error: 'Invalid request body' }, { status: 400 });
	}
	const payment_type = body.payment_type === 'general' ? 'general' : 'invoice';
	const amount =
		typeof body.amount === 'number' ? body.amount : parseFloat(String(body.amount ?? ''));
	if (isNaN(amount) || amount <= 0)
		return json({ error: 'Please enter a valid amount greater than zero' }, { status: 400 });

	const supabase = createClient(event);
	const {
		data: { user }
	} = await supabase.auth.getUser();
	if (!user) return json({ error: 'Sign in to record payments.' }, { status: 401 });
	const memberships = await getUserMemberships(supabase, user.id);
	const activeOrgId = resolveActiveOrgId(event.cookies.get('active_org'), memberships as never);
	const role = getRoleForOrg(memberships as never, activeOrgId);
	if (!activeOrgId || !canWrite(role)) {
		return json({ error: 'Your role cannot record payments.' }, { status: 403 });
	}

	const admin = createAdminClient();
	const { terminalId: validatedTerminalId, error: terminalError } = await resolveTerminalId(admin, {
		terminalId: body.terminal_id?.trim() || null,
		branchId: body.branch_id?.trim() || null,
		orgId: activeOrgId,
		role,
		userEmail: user.email ?? ''
	});
	if (terminalError) return terminalError;

	if (payment_type === 'invoice') {
		const invoice_id = body.invoice_id?.trim();
		if (!invoice_id)
			return json({ error: 'Invoice ID is required for invoice payments' }, { status: 400 });

		const invoice = await getInvoice(supabase, invoice_id);
		if (!invoice)
			return json(
				{ error: 'Invoice not found. Check the invoice ID and try again.' },
				{ status: 404 }
			);

		if (invoice.status === 'paid') {
			return json(
				{ error: 'This invoice is already fully paid. You cannot add more payments.' },
				{ status: 400 }
			);
		}

		const total = Number(invoice.total_amount ?? 0);
		const totalPaid = await getTotalPaidForInvoice(supabase, invoice_id);
		const remaining = Math.round((total - totalPaid) * 100) / 100;
		if (remaining <= 0) {
			return json(
				{ error: 'This invoice has no remaining balance. It may have been fully paid.' },
				{ status: 400 }
			);
		}
		if (amount > remaining) {
			const formatter = new Intl.NumberFormat('en-NG', {
				style: 'currency',
				currency: 'NGN',
				minimumFractionDigits: 2
			});
			return json(
				{
					error: `Amount exceeds remaining balance. Maximum you can add is ${formatter.format(remaining)}.`
				},
				{ status: 400 }
			);
		}

		const { error } = await insertPayment(supabase, {
			invoice_id,
			amount,
			payment_method: body.payment_method,
			notes: body.notes,
			terminal_id: validatedTerminalId ?? null
		});
		if (error) {
			const message = error instanceof Error ? error.message : String(error);
			return json({ error: message || 'Failed to record payment' }, { status: 500 });
		}

		const newTotalPaid = totalPaid + amount;
		if (newTotalPaid >= total - 0.01) {
			await updateInvoiceStatus(supabase, invoice_id, 'paid');
		}
		return json({ ok: true });
	}

	// General payment: no invoice
	const { error } = await insertPayment(supabase, {
		invoice_id: null,
		amount,
		payment_method: body.payment_method,
		notes: body.notes,
		terminal_id: validatedTerminalId ?? null
	});
	if (error) {
		const message = error instanceof Error ? error.message : String(error);
		return json({ error: message || 'Failed to record payment' }, { status: 500 });
	}
	return json({ ok: true });
};
