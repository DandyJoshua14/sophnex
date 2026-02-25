import { redirect } from '@sveltejs/kit';
import type { RequestEvent } from '@sveltejs/kit';
import { isBusinessUser, isAcademyUser } from '$lib/academy/types';

export async function load(event: RequestEvent) {
	if (!event.locals.user) {
		return { error: event.url.searchParams.get('error') ?? null };
	}
	const email = event.locals.user.email?.toLowerCase() ?? null;
	const redirectTo = event.url.searchParams.get('redirect');
	if (redirectTo) throw redirect(303, redirectTo);
	if (isBusinessUser(email) || isAcademyUser(email)) throw redirect(303, '/dashboard');
	throw redirect(303, '/login?error=no-access');
}
