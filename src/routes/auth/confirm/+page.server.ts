import { fail, redirect } from '@sveltejs/kit';
import type { Actions, RequestEvent } from './$types';
import { createClient } from '$lib/supabase/server';
import type { EmailOtpType } from '@supabase/supabase-js';

/**
 * Email confirmation landing (?token_hash=&type=&next=).
 *
 * IMPORTANT: verification happens on POST, not on page view. Email clients,
 * link scanners and prefetchers routinely open links without the user —
 * verifying on GET would burn the single-use token before the human clicks,
 * producing exactly the "invalid token on login, but actually verified"
 * failure. The page below just renders a button; only its POST consumes
 * the token.
 */
export async function load(event: RequestEvent) {
	return {
		token_hash: event.url.searchParams.get('token_hash') ?? '',
		type: (event.url.searchParams.get('type') ?? '') as EmailOtpType | '',
		next: event.url.searchParams.get('next') || '/dashboard'
	};
}

export const actions: Actions = {
	default: async (event) => {
		const formData = await event.request.formData();
		const token_hash = String(formData.get('token_hash') ?? '');
		const type = String(formData.get('type') ?? '') as EmailOtpType;
		const next = String(formData.get('next') ?? '') || '/dashboard';
		if (!token_hash || !type) {
			return fail(400, {
				error: 'This confirmation link is incomplete. Request a new verification email.'
			});
		}
		const supabase = createClient(event);
		const { error } = await supabase.auth.verifyOtp({ token_hash, type });
		if (error) {
			// Token already used (e.g. double click) yet the account may be
			// verified — send them to sign in with a plain message instead
			// of an alarming error.
			if (/expired|invalid|used|consumed/i.test(error.message)) {
				throw redirect(
					303,
					'/login?notice=' +
						encodeURIComponent(
							'This link was already used. Your email may already be verified — try signing in.'
						)
				);
			}
			return fail(400, { error: error.message });
		}
		throw redirect(303, next);
	}
};
