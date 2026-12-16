import type { SupabaseClient } from '@supabase/supabase-js';
import type { PaymentRecord } from '$lib/db/types';

export interface PaymentWithInvoice extends PaymentRecord {
	/** Client name from linked invoice */
	invoice_client_name?: string | null;
}

export async function getPayments(
	client: SupabaseClient,
	opts: {
		limit?: number;
		offset?: number;
		invoiceId?: string;
		method?: string;
		from?: string;
		to?: string;
		search?: string;
		/** Scope to an organisation; legacy untagged rows (org_id null) stay visible. Null shows only untagged rows. */
		orgId?: string | null;
	} = {}
): Promise<{ data: PaymentRecord[]; total: number }> {
	const { limit = 20, offset = 0, invoiceId, method, from, to, search, orgId } = opts;
	let q = client.from('payments').select('*', { count: 'exact', head: false });
	if (orgId) q = q.or(`org_id.eq.${orgId},org_id.is.null`);
	else q = q.is('org_id', null);
	if (invoiceId) q = q.eq('invoice_id', invoiceId);
	if (method) q = q.eq('payment_method', method);
	if (from) q = q.gte('payment_date', from);
	if (to) q = q.lte('payment_date', to);
	if (search?.trim()) {
		const t = search.trim();
		const { data: invRows } = await client
			.from('invoices')
			.select('id')
			.or(`id.ilike.%${t}%,client_name.ilike.%${t}%`);
		const ids = (invRows ?? []).map((r: { id: string }) => r.id);
		if (ids.length === 0) return { data: [], total: 0 };
		q = q.in('invoice_id', ids);
	}
	const { data, error, count } = await q
		.order('payment_date', { ascending: false })
		.range(offset, offset + limit - 1);
	if (error) throw error;
	return { data: (data ?? []) as PaymentRecord[], total: count ?? 0 };
}

export async function getPaymentById(
	client: SupabaseClient,
	id: string
): Promise<PaymentRecord | null> {
	const { data, error } = await client.from('payments').select('*').eq('id', id).single();
	if (error?.code === 'PGRST116') return null;
	if (error) throw error;
	return data as PaymentRecord;
}

export async function getTotalPaidForInvoice(
	client: SupabaseClient,
	invoiceId: string
): Promise<number> {
	const { data, error } = await client
		.from('payments')
		.select('amount')
		.eq('invoice_id', invoiceId);
	if (error) throw error;
	const sum = (data ?? []).reduce((a: number, r: { amount: number }) => a + Number(r.amount), 0);
	return Math.round(sum * 100) / 100;
}

export async function getTotalPaidByInvoiceIds(
	client: SupabaseClient,
	invoiceIds: string[]
): Promise<Record<string, number>> {
	if (invoiceIds.length === 0) return {};
	const { data, error } = await client
		.from('payments')
		.select('invoice_id, amount')
		.in('invoice_id', invoiceIds);
	if (error) throw error;
	const map: Record<string, number> = {};
	for (const r of data ?? []) {
		const id = (r as { invoice_id: string; amount: number }).invoice_id;
		const amt = Number((r as { invoice_id: string; amount: number }).amount ?? 0);
		map[id] = (map[id] ?? 0) + amt;
	}
	for (const id of Object.keys(map)) map[id] = Math.round(map[id] * 100) / 100;
	return map;
}

export async function insertPayment(
	client: SupabaseClient,
	row: {
		invoice_id: string | null;
		amount: number;
		payment_method?: string;
		payment_date?: string;
		notes?: string;
		terminal_id?: string | null;
		/** Every payment belongs to exactly one organisation — required, never null. */
		org_id: string;
	}
): Promise<{ error: unknown }> {
	if (!row.org_id?.trim())
		return { error: new Error('An organisation is required to save a payment.') };
	const { error } = await client.from('payments').insert({
		invoice_id: row.invoice_id ?? null,
		amount: row.amount,
		payment_method: row.payment_method ?? null,
		payment_date: row.payment_date ?? new Date().toISOString(),
		notes: row.notes ?? null,
		terminal_id: row.terminal_id ?? null,
		org_id: row.org_id
	});
	return { error: error ?? null };
}
