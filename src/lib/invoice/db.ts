import type { SupabaseClient } from '@supabase/supabase-js';
import { generateInvoiceId } from '$lib/invoice/invoiceId';
import type { InvoiceDetails, InvoiceRecord, InvoiceStatus } from '$lib/invoice/types';

export interface InvoiceListOpts {
	limit?: number;
	offset?: number;
	status?: InvoiceStatus;
	search?: string;
	sortBy?: 'date_created' | 'total_amount';
	sortDir?: 'asc' | 'desc';
	/** Scope to an organisation; legacy untagged rows (org_id null) stay visible. Null shows only untagged rows. */
	orgId?: string | null;
}

export interface InvoiceRow {
	id: string;
	details: InvoiceDetails;
	date_created: string;
	client_name: string;
	client_email: string;
	status: InvoiceStatus;
	total_amount: number;
	updated_at: string;
}

function formatDateSegment(d: Date): string {
	const day = String(d.getDate()).padStart(2, '0');
	const month = String(d.getMonth() + 1).padStart(2, '0');
	const year = String(d.getFullYear()).slice(-2);
	return `${day}${month}${year}`;
}

export async function getInvoices(
	client: SupabaseClient,
	opts: InvoiceListOpts = {}
): Promise<{ data: InvoiceRecord[]; total: number }> {
	const {
		limit = 20,
		offset = 0,
		status,
		search,
		sortBy = 'date_created',
		sortDir = 'desc',
		orgId
	} = opts;
	let q = client.from('invoices').select('*', { count: 'exact', head: false });
	if (orgId) q = q.or(`org_id.eq.${orgId},org_id.is.null`);
	else q = q.is('org_id', null);
	if (status) q = q.eq('status', status);
	if (search?.trim()) {
		const t = search.trim();
		q = q.or(`id.ilike.%${t}%,client_name.ilike.%${t}%`);
	}
	const orderCol = sortBy === 'total_amount' ? 'total_amount' : 'date_created';
	const { data, error, count } = await q
		.order(orderCol, { ascending: sortDir === 'asc' })
		.range(offset, offset + limit - 1);
	if (error) throw error;
	return { data: (data ?? []) as InvoiceRecord[], total: count ?? 0 };
}

export async function getInvoice(
	client: SupabaseClient,
	id: string
): Promise<InvoiceRecord | null> {
	const { data, error } = await client.from('invoices').select('*').eq('id', id).single();
	if (error) {
		if (error.code === 'PGRST116') return null; // no rows
		throw error;
	}
	return data as InvoiceRecord;
}

export async function getNextInvoiceId(client: SupabaseClient): Promise<string> {
	const now = new Date();
	const dateSegment = formatDateSegment(now);
	const prefix = `INV-${dateSegment}-`;

	const { data, error } = await client.from('invoices').select('id').like('id', `${prefix}%`);

	if (error) throw error;

	const count = data?.length ?? 0;
	return generateInvoiceId(now, count);
}

export async function insertInvoice(
	client: SupabaseClient,
	id: string,
	details: InvoiceDetails,
	status: InvoiceStatus,
	/** Every invoice belongs to exactly one organisation — required, never null. */
	orgId: string,
	/** Optional Paystack virtual terminal whose account number shows on the invoice. */
	virtualTerminalId?: string | null
): Promise<{ error: unknown }> {
	if (!orgId?.trim())
		return { error: new Error('An organisation is required to save an invoice.') };
	const row = {
		id,
		details,
		date_created: new Date().toISOString(),
		client_name: details.client.name,
		client_email: details.client.email,
		status,
		total_amount: details.total,
		updated_at: new Date().toISOString(),
		org_id: orgId,
		virtual_terminal_id: virtualTerminalId ?? null
	};
	const { error } = await client.from('invoices').insert(row);
	return { error: error ?? null } as { error: unknown };
}

export async function updateInvoiceStatus(
	client: SupabaseClient,
	id: string,
	status: InvoiceStatus
): Promise<{ error: unknown }> {
	const { error } = await client
		.from('invoices')
		.update({ status, updated_at: new Date().toISOString() })
		.eq('id', id);
	return { error: error ?? null } as { error: unknown };
}

/** If total paid >= invoice total, mark invoice as paid. Call after summing payments. */
export async function reconcileInvoiceStatus(
	client: SupabaseClient,
	invoiceId: string,
	totalPaid: number,
	totalAmount: number,
	currentStatus: InvoiceStatus | null
): Promise<{ error: unknown }> {
	if (currentStatus === 'paid') return { error: null };
	if (totalAmount <= 0) return { error: null };
	if (totalPaid < totalAmount) return { error: null };
	return updateInvoiceStatus(client, invoiceId, 'paid');
}

export async function deleteInvoice(
	client: SupabaseClient,
	id: string
): Promise<{ error: unknown }> {
	const { error } = await client.from('invoices').delete().eq('id', id);
	return { error: error ?? null } as { error: unknown };
}

export async function updateInvoice(
	client: SupabaseClient,
	id: string,
	details: InvoiceDetails,
	status?: InvoiceStatus,
	/**
	 * Virtual terminal assignment. Undefined leaves the current assignment
	 * untouched; a string assigns it; null clears it.
	 */
	virtualTerminalId?: string | null
): Promise<{ error: unknown }> {
	const existing = await getInvoice(client, id);
	if (!existing) return { error: new Error('Invoice not found') };

	const { error } = await client
		.from('invoices')
		.update({
			details,
			client_name: details.client.name,
			client_email: details.client.email,
			status: status ?? existing.status,
			total_amount: details.total,
			updated_at: new Date().toISOString(),
			...(virtualTerminalId !== undefined ? { virtual_terminal_id: virtualTerminalId } : {})
		})
		.eq('id', id);

	return { error: error ?? null } as { error: unknown };
}
