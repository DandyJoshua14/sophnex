import { createAdminClient, createClient } from '$lib/supabase/server';
import { getInvoice } from '$lib/invoice/db';
import { insertPayment, getTotalPaidForInvoice } from '$lib/db/payments';
import { updateInvoiceStatus } from '$lib/invoice/db';
import { getUserMemberships, resolveActiveOrgId, getRoleForOrg } from '$lib/organisations/orgs';
import { canWrite, canManageMembers, type OrgRole } from '$lib/organisations/roles';
import { getVisibleTerminals, staffBranchIds } from '$lib/db/terminals';
import { notifyStaffPaymentAlert } from '$lib/notifications/whatsapp';
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

/**
 * Validate shop + terminal for a payment.
 * Rules: a shop is always required. Cash needs no terminal. Any other
 * method must use a terminal when one is available for the shop — unless
 * none is available (small shops without a terminal can still record
 * transfers). Provided terminals must be org-scoped, active, assigned to
 * the chosen shop, and visible to the caller.
 */
async function resolveTerminalId(
	admin: ReturnType<typeof createAdminClient>,
	args: {
		terminalId: string | null;
		branchId: string | null;
		orgId: string;
		role: OrgRole | null;
		userEmail: string;
		method: string;
	}
): Promise<{ terminalId?: string | null; error?: ReturnType<typeof json> }> {
	const branchId = args.branchId;
	if (!branchId) {
		return { error: json({ error: 'Select a shop for this payment.' }, { status: 400 }) };
	}
	const { data: branch } = await admin
		.from('branches')
		.select('id')
		.eq('id', branchId)
		.eq('org_id', args.orgId)
		.maybeSingle();
	if (!branch) return { error: json({ error: 'Unknown shop.' }, { status: 400 }) };

	if (!canManageMembers(args.role)) {
		const mine = await staffBranchIds(admin, args.orgId, args.userEmail);
		if (!mine.includes(branchId)) {
			return {
				error: json({ error: 'That shop is not assigned to you.' }, { status: 403 })
			};
		}
	}

	const isCash = args.method.trim().toLowerCase() === 'cash';
	const available = await getVisibleTerminals(admin, {
		orgId: args.orgId,
		role: args.role,
		userEmail: args.userEmail,
		branchId
	});

	if (!args.terminalId) {
		if (!isCash && available.length > 0) {
			return {
				error: json(
					{ error: 'Select a terminal for this payment, or choose Cash.' },
					{ status: 400 }
				)
			};
		}
		return { terminalId: null };
	}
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
	if (t.branch_id !== branchId) {
		return { error: json({ error: 'Terminal is not assigned to that shop.' }, { status: 400 }) };
	}
	// Visibility rule: non-managers may only use their own shop's terminals.
	if (!canManageMembers(args.role)) {
		if (!available.some((v) => v.id === args.terminalId)) {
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
	const admin = createAdminClient();
	const memberships = await getUserMemberships(admin, user.id);
	const activeOrgId = resolveActiveOrgId(event.cookies.get('active_org'), memberships as never);
	const role = getRoleForOrg(memberships as never, activeOrgId);
	if (!activeOrgId || !canWrite(role)) {
		return json({ error: 'Your role cannot record payments.' }, { status: 403 });
	}

	const { terminalId: validatedTerminalId, error: terminalError } = await resolveTerminalId(admin, {
		terminalId: body.terminal_id?.trim() || null,
		branchId: body.branch_id?.trim() || null,
		orgId: activeOrgId,
		role,
		userEmail: user.email ?? '',
		method: String(body.payment_method ?? '')
	});
	if (terminalError) return terminalError;

	// WhatsApp alert to the shop's staff when a terminal payment lands.
	// Best-effort: never fails the payment itself.
	const notifyTerminalPayment = async (paidInvoiceId: string | null) => {
		if (!validatedTerminalId) return;
		const { data: term } = await admin
			.from('terminals')
			.select('label')
			.eq('id', validatedTerminalId)
			.maybeSingle();
		await notifyStaffPaymentAlert(admin, {
			orgId: activeOrgId,
			branchId: body.branch_id?.trim() || null,
			terminalLabel: (term as { label?: string } | null)?.label ?? null,
			amount,
			method: body.payment_method ?? null,
			invoiceId: paidInvoiceId
		}).catch(() => 0);
	};

	if (payment_type === 'invoice') {
		const invoice_id = body.invoice_id?.trim();
		if (!invoice_id)
			return json({ error: 'Invoice ID is required for invoice payments' }, { status: 400 });

		const invoice = await getInvoice(admin, invoice_id);
		if (!invoice)
			return json(
				{ error: 'Invoice not found. Check the invoice ID and try again.' },
				{ status: 404 }
			);
		const invoiceOrg = (invoice as { org_id?: string | null }).org_id ?? null;
		if (invoiceOrg && invoiceOrg !== activeOrgId) {
			return json({ error: 'Invoice belongs to another organisation.' }, { status: 403 });
		}

		if (invoice.status === 'paid') {
			return json(
				{ error: 'This invoice is already fully paid. You cannot add more payments.' },
				{ status: 400 }
			);
		}

		const total = Number(invoice.total_amount ?? 0);
		const totalPaid = await getTotalPaidForInvoice(admin, invoice_id);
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

		const { error } = await insertPayment(admin, {
			invoice_id,
			amount,
			payment_method: body.payment_method,
			notes: body.notes,
			terminal_id: validatedTerminalId ?? null,
			org_id: invoiceOrg ?? activeOrgId
		});
		if (error) {
			const message = error instanceof Error ? error.message : String(error);
			return json({ error: message || 'Failed to record payment' }, { status: 500 });
		}

		const newTotalPaid = totalPaid + amount;
		if (newTotalPaid >= total - 0.01) {
			await updateInvoiceStatus(admin, invoice_id, 'paid');
		}
		await notifyTerminalPayment(invoice_id);
		return json({ ok: true });
	}

	// General payment: no invoice
	const { error } = await insertPayment(admin, {
		invoice_id: null,
		amount,
		payment_method: body.payment_method,
		notes: body.notes,
		terminal_id: validatedTerminalId ?? null,
		org_id: activeOrgId
	});
	if (error) {
		const message = error instanceof Error ? error.message : String(error);
		return json({ error: message || 'Failed to record payment' }, { status: 500 });
	}
	await notifyTerminalPayment(null);
	return json({ ok: true });
};
