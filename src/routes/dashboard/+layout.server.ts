import type { RequestEvent } from '@sveltejs/kit';

export async function load(event: RequestEvent) {
	const user = event.locals.user;
	return {
		user: user
			? {
					email: user.email ?? '',
					name: (user.user_metadata?.full_name as string) ?? user.email ?? 'User'
				}
			: null
	};
}
