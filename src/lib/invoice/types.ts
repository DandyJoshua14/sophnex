/**
 * Types for the existing Supabase table `public.invoices`.
 *
 * Table schema (table already exists, no migrations):
 *   id text PK, client_name text, client_email text, status text default 'draft',
 *   total_amount numeric(12,2) default 0, details jsonb, date_created timestamptz, updated_at timestamptz
 *   + trigger update_updated_at_column() on before update
 */

/** Data stored in the `details` JSONB column. */
export interface InvoiceClient {
	name: string;
	email: string;
	address: string;
}

export interface InvoiceLineItem {
	description: string;
	quantity: number;
	unit_price: number;
	subtotal: number;
}

export interface InvoiceDiscount {
	type: 'percentage' | 'fixed';
	value: number;
}

export interface InvoiceTax {
	percentage: number;
}

export interface InvoiceDetails {
	client: InvoiceClient;
	items: InvoiceLineItem[];
	discount: InvoiceDiscount;
	tax: InvoiceTax;
	subtotal: number;
	total: number;
	invoice_date: string; // ISO date string
}

export type InvoiceStatus = 'unpaid' | 'draft' | 'sent' | 'paid';

/** Row shape from `public.invoices` (columns may be null per DB schema). */
export interface InvoiceRecord {
	id: string;
	details: InvoiceDetails;
	date_created: string | null;
	client_name: string | null;
	client_email: string | null;
	status: InvoiceStatus | null;
	total_amount: number | null;
	updated_at: string | null;
	org_id?: string | null;
	virtual_terminal_id?: string | null;
}

/** Form/editable line item (subtotal computed) */
export interface InvoiceLineItemInput {
	description: string;
	quantity: number;
	unit_price: number;
}
