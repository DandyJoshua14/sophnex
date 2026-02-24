import { redirect } from '@sveltejs/kit';
import { createClient } from '$lib/supabase/server';
import type { Handle } from '@sveltejs/kit';

const publicPaths = ['/', '/login'];
const publicInvoicePattern = /^\/invoice\/[^/]+$/; // /invoice/INV-xxx only (no /edit)

export const handle: Handle = async ({ event, resolve }) => {
	const pathname = event.url.pathname;
	const isPublic =
		publicPaths.includes(pathname) ||
		(publicInvoicePattern.test(pathname) && !pathname.includes('/edit'));

	const supabase = createClient(event);
	const {
		data: { session }
	} = await supabase.auth.getSession();

	event.locals.session = session ?? null;
	event.locals.user = session?.user ?? null;

	if (!isPublic && !session) {
		throw redirect(303, '/login?redirect=' + encodeURIComponent(pathname));
	}

	return resolve(event);
};
