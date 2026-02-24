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
		data: { user },
		error
	} = await supabase.auth.getUser();

	if (error) {
		event.locals.session = null;
		event.locals.user = null;
	} else {
		event.locals.user = user ?? null;
		event.locals.session = null; // Prefer getUser(); session not populated when using getUser()
	}

	if (!isPublic && !event.locals.user) {
		throw redirect(303, '/login?redirect=' + encodeURIComponent(pathname));
	}

	return resolve(event);
};
