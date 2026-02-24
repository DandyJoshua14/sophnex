import { createClient } from '$lib/supabase/server';
import { getInvoice } from '$lib/invoice/db';
import { insertPayment, getTotalPaidForInvoice } from '$lib/db/payments';
import { updateInvoiceStatus } from '$lib/invoice/db';
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async (event) => {
	let body: { payment_type?: string; invoice_id?: string; amount?: number; payment_method?: string; notes?: string };
	try {
		body = await event.request.json();
	} catch {
		return json({ error: 'Invalid request body' }, { status: 400 });
	}
	const payment_type = body.payment_type === 'general' ? 'general' : 'invoice';
	const amount = typeof body.amount === 'number' ? body.amount : parseFloat(String(body.amount ?? ''));
	if (isNaN(amount) || amount <= 0) return json({ error: 'Please enter a valid amount greater than zero' }, { status: 400 });

	const supabase = createClient(event);

	if (payment_type === 'invoice') {
		const invoice_id = body.invoice_id?.trim();
		if (!invoice_id) return json({ error: 'Invoice ID is required for invoice payments' }, { status: 400 });

		const invoice = await getInvoice(supabase, invoice_id);
		if (!invoice) return json({ error: 'Invoice not found. Check the invoice ID and try again.' }, { status: 404 });

		if (invoice.status === 'paid') {
			return json({ error: 'This invoice is already fully paid. You cannot add more payments.' }, { status: 400 });
		}

		const total = Number(invoice.total_amount ?? 0);
		const totalPaid = await getTotalPaidForInvoice(supabase, invoice_id);
		const remaining = Math.round((total - totalPaid) * 100) / 100;
		if (remaining <= 0) {
			return json({ error: 'This invoice has no remaining balance. It may have been fully paid.' }, { status: 400 });
		}
		if (amount > remaining) {
			const formatter = new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', minimumFractionDigits: 2 });
			return json({
				error: `Amount exceeds remaining balance. Maximum you can add is ${formatter.format(remaining)}.`
			}, { status: 400 });
		}

		const { error } = await insertPayment(supabase, {
			invoice_id,
			amount,
			payment_method: body.payment_method,
			notes: body.notes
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
		notes: body.notes
	});
	if (error) {
		const message = error instanceof Error ? error.message : String(error);
		return json({ error: message || 'Failed to record payment' }, { status: 500 });
	}
	return json({ ok: true });
};
