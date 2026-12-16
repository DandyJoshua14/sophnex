import { redirect } from '@sveltejs/kit';
import type { RequestEvent } from '@sveltejs/kit';

export async function load(event: RequestEvent) {
	if (!event.locals.user) {
		return {
			error: event.url.searchParams.get('error') ?? null,
			notice: event.url.searchParams.get('notice') ?? null
		};
	}
	const redirectTo = event.url.searchParams.get('redirect');
	if (redirectTo) throw redirect(303, redirectTo);
	throw redirect(303, '/dashboard');
}
