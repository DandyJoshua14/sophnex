import type { RequestEvent } from '@sveltejs/kit';
import { isAcademyUser } from '$lib/academy/types';

export async function load(event: RequestEvent) {
	const user = event.locals.user;
	const email = user?.email?.toLowerCase() ?? null;
	if (!user || !isAcademyUser(email)) {
		return { user: null };
	}
	return {
		user: {
			email: user.email ?? '',
			name: (user.user_metadata?.full_name as string) ?? user.email ?? 'Academy Admin'
		}
	};
}
