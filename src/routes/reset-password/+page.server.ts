import { fail, redirect } from '@sveltejs/kit';
import type { Actions, RequestEvent } from './$types';
import { createClient } from '$lib/supabase/server';

/**
 * Set a new password after email ownership was verified (recovery link ->
 * /auth/confirm -> here). Requires the recovery session; signed-out visits
 * bounce to login.
 */
export async function load(event: RequestEvent) {
	if (!event.locals.user) throw redirect(303, '/login');
	return {};
}

export const actions: Actions = {
	default: async (event: RequestEvent) => {
		if (!event.locals.user) throw redirect(303, '/login');
		const formData = await event.request.formData();
		const password = String(formData.get('password') ?? '');
		const confirm = String(formData.get('confirm') ?? '');
		if (password.length < 8) {
			return fail(400, { error: 'Password must be at least 8 characters.' });
		}
		if (password !== confirm) {
			return fail(400, { error: 'Passwords do not match.' });
		}
		const supabase = createClient(event);
		const { error } = await supabase.auth.updateUser({ password });
		if (error) {
			return fail(400, { error: error.message });
		}
		throw redirect(
			303,
			'/login?notice=' + encodeURIComponent('Password updated. Sign in with your new password.')
		);
	}
};
