import { redirect } from '@sveltejs/kit';
import type { RequestEvent } from '@sveltejs/kit';

export async function load(event: RequestEvent) {
	// If already logged in, redirect to dashboard (or redirect param)
	const session = event.locals.session;
	if (session) {
		const redirectTo = event.url.searchParams.get('redirect') || '/dashboard';
		throw redirect(303, redirectTo);
	}
	return {};
}
