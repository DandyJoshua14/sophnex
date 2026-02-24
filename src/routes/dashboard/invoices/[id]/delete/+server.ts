import { createClient } from '$lib/supabase/server';
import { deleteInvoice } from '$lib/invoice/db';
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async (event) => {
	const id = event.params.id;
	if (!id) return json({ error: 'Missing id' }, { status: 400 });
	const supabase = createClient(event);
	const { error } = await deleteInvoice(supabase, id);
	if (error) {
		const message = error instanceof Error ? error.message : String(error);
		return json({ error: message || 'Failed to delete invoice' }, { status: 500 });
	}
	return json({ ok: true });
};
