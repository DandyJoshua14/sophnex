import { redirect } from '@sveltejs/kit';
import type { RequestEvent } from '@sveltejs/kit';

export async function load(event: RequestEvent) {
	// Last-resort handler for email links that Supabase addressed to the Site
	// URL instead of our redirect target (?code=... with no path). Bounce them
	// to the prefetch-safe confirm page instead of stranding the user on the
	// landing page with an unconsumed code.
	const code = event.url.searchParams.get('code');
	if (code) {
		const next = event.url.searchParams.get('next') || '/dashboard';
		throw redirect(
			303,
			`/auth/confirm?code=${encodeURIComponent(code)}&next=${encodeURIComponent(next)}`
		);
	}
	const user = event.locals.user;
	return {
		loggedIn: !!user
	};
}
