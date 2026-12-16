import { redirect } from '@sveltejs/kit';
import { createClient } from '$lib/supabase/server';
import type { Handle } from '@sveltejs/kit';

const publicPaths = ['/', '/login', '/signup', '/forgot-password'];
const authConfirmPrefix = '/auth/confirm';
const publicInvoicePattern = /^\/invoice\/[^/]+$/;
const publicEventPattern = /^\/event\/[^/]+$/;
const publicSitesPattern = /^\/sites\/[^/]+$/;
const apiEventsPrefix = '/api/events';
const apiBrandkitPrefix = '/api/brandkit';
const calendarPattern = /^\/api\/events\/[^/]+\/(calendar|qr\/[^/]+)$/;

function isPublicPath(pathname: string): boolean {
	if (publicPaths.includes(pathname)) return true;
	if (pathname.startsWith(authConfirmPrefix)) return true;
	if (publicInvoicePattern.test(pathname) && !pathname.includes('/edit')) return true;
	if (publicEventPattern.test(pathname)) return true;
	if (publicSitesPattern.test(pathname)) return true;
	return false;
}

export const handle: Handle = async ({ event, resolve }) => {
	const pathname = event.url.pathname;

	// API routes with their own verification (webhooks, public registration, calendar/QR downloads) — no auth required
	if (
		pathname === '/api/events/paystack/webhook' ||
		pathname === '/api/events/external-register' ||
		pathname.startsWith(apiEventsPrefix) ||
		pathname.startsWith(apiBrandkitPrefix) ||
		calendarPattern.test(pathname)
	) {
		return resolve(event);
	}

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
		event.locals.session = null;
	}
	event.locals.activeOrgId = event.cookies.get('active_org') ?? null;
	event.locals.orgRole = null;

	// Public paths: no auth required
	if (isPublicPath(pathname)) {
		if (event.locals.user && (pathname === '/login' || pathname === '/signup')) {
			throw redirect(303, '/dashboard');
		}
		return resolve(event);
	}

	// Require auth for all other routes
	if (!event.locals.user) {
		throw redirect(303, '/login?redirect=' + encodeURIComponent(pathname));
	}

	return resolve(event);
};
