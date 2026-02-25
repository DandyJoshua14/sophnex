import type { RequestEvent } from '@sveltejs/kit';
import { isBusinessUser, isAcademyUser } from '$lib/academy/types';

export async function load(event: RequestEvent) {
	const user = event.locals.user;
	const email = user?.email?.toLowerCase() ?? null;
	return {
		loggedIn: !!user,
		canAccessBusiness: !!user && isBusinessUser(email),
		canAccessAcademy: !!user && isAcademyUser(email)
	};
}
