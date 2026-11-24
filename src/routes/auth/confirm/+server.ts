import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { createClient } from '$lib/supabase/server';
import type { EmailOtpType } from '@supabase/supabase-js';

/**
 * Handles Supabase email confirmation links (?token_hash=&type=).
 * Verifies the OTP, establishes the session, then sends the user onward.
 * Supabase Auth → URL Configuration → Site URL must be this app's URL
 * for the default email templates to land here.
 */
export const GET: RequestHandler = async (event) => {
	const token_hash = event.url.searchParams.get('token_hash');
	const type = event.url.searchParams.get('type') as EmailOtpType | null;
	const next = event.url.searchParams.get('next') || '/dashboard';

	if (!token_hash || !type) {
		throw redirect(303, '/login?error=' + encodeURIComponent('Invalid or expired confirmation link.'));
	}

	const supabase = createClient(event);
	const { error } = await supabase.auth.verifyOtp({ token_hash, type });

	if (error) {
		throw redirect(303, '/login?error=' + encodeURIComponent(error.message));
	}

	throw redirect(303, next);
};
