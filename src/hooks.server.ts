import { redirect } from '@sveltejs/kit';
import { createClient } from '$lib/supabase/server';
import { startSupabaseKeepAlive } from '$lib/supabase/keepAlive';
import { isBusinessUser, isAcademyUser } from '$lib/academy/types';
import type { Handle } from '@sveltejs/kit';

startSupabaseKeepAlive();

const publicPaths = ['/', '/login'];
const publicInvoicePattern = /^\/invoice\/[^/]+$/;
const publicAcademyPaths = ['/academy/register'];
const publicEventPattern = /^\/event\/[^/]+$/;
const academyPathPrefix = '/academy';
const apiAcademyPrefix = '/api/academy';
const apiEventsPrefix = '/api/events';

function isPublicPath(pathname: string): boolean {
	if (publicPaths.includes(pathname)) return true;
	if (publicInvoicePattern.test(pathname) && !pathname.includes('/edit')) return true;
	if (publicAcademyPaths.includes(pathname)) return true;
	if (publicEventPattern.test(pathname)) return true;
	return false;
}

function isApiAcademy(pathname: string): boolean {
	return pathname.startsWith(apiAcademyPrefix);
}

function isAcademyRoute(pathname: string): boolean {
	return pathname.startsWith(academyPathPrefix);
}

export const handle: Handle = async ({ event, resolve }) => {
	const pathname = event.url.pathname;

	// API routes that use their own verification (webhook, external-register, cron) — no auth required
	if (pathname === '/api/academy/paystack/webhook' || pathname === '/api/academy/external-register' || pathname.startsWith('/api/events/')) {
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

	const email = event.locals.user?.email?.toLowerCase() ?? null;

	// Public paths: no auth required
	if (isPublicPath(pathname)) {
		// If logged in and on login page, redirect to home or correct dashboard
		if (event.locals.user && pathname === '/login') {
			if (isBusinessUser(email)) throw redirect(303, '/dashboard');
			if (isAcademyUser(email)) throw redirect(303, '/academy/dashboard');
			throw redirect(303, '/login?error=no-access');
		}
		return resolve(event);
	}

	// Require auth for all other routes
	if (!event.locals.user) {
		throw redirect(303, '/login?redirect=' + encodeURIComponent(pathname));
	}

	// Business-only user must never access academy
	if (isBusinessUser(email) && !isAcademyUser(email) && (isAcademyRoute(pathname) || isApiAcademy(pathname))) {
		throw redirect(303, '/dashboard');
	}

	// Academy-only user must never access main business dashboard
	if (isAcademyUser(email) && !isBusinessUser(email)) {
		const isMainApp = pathname.startsWith('/dashboard') || pathname.startsWith('/invoice');
		if (isMainApp) {
			throw redirect(303, '/academy/dashboard');
		}
	}

	// Other authenticated emails: no access
	if (!isBusinessUser(email) && !isAcademyUser(email)) {
		throw redirect(303, '/login?error=no-access');
	}

	return resolve(event);
};
