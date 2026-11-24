import type { RequestEvent } from '@sveltejs/kit';

export async function load(event: RequestEvent) {
	const user = event.locals.user;
	return {
		loggedIn: !!user
	};
}
