import { fail, redirect } from '@sveltejs/kit';
import type { Actions, RequestEvent } from './$types';
import { createClient } from '$lib/supabase/server';

/**
 * Password reset via typed OTP code (no links):
 *  1. default action emails a 6-digit code (Supabase {{ .Token }}) and
 *     reveals the code-entry step.
 *  2. verify action checks the code (type 'recovery'), which establishes the
 *     recovery session, then sends the user to /reset-password.
 * The old link flow (/auth/confirm) keeps working as a fallback.
 */
export const actions: Actions = {
	send: async (event: RequestEvent) => {
		const formData = await event.request.formData();
		const email = String(formData.get('email') ?? '')
			.trim()
			.toLowerCase();
		if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
			return fail(400, { error: 'Enter a valid email address.' });
		}
		const supabase = createClient(event);
		const { error } = await supabase.auth.resetPasswordForEmail(email);
		// Never reveal whether the email is registered.
		if (error) console.error('Password reset request failed:', error.message);
		return { sent: true, email, emailedAt: Date.now() };
	},

	verify: async (event: RequestEvent) => {
		const formData = await event.request.formData();
		const email = String(formData.get('email') ?? '')
			.trim()
			.toLowerCase();
		const code = String(formData.get('code') ?? '').trim();
		if (!email) return fail(400, { error: 'Missing email — start over.', email });
		// Length-agnostic: Supabase's OTP length is a project setting (6 by
		// default, 8 on many projects) — never reject a real code client-side.
		// verifyOtp is the authority on validity.
		if (!/^\d{6,10}$/.test(code)) {
			return fail(400, {
				error: 'Enter the code from the email (digits only).',
				email,
				sent: true
			});
		}
		const supabase = createClient(event);
		const { data, error } = await supabase.auth.verifyOtp({ email, token: code, type: 'recovery' });
		if (error) {
			// Log the full Supabase verdict server-side for diagnosis …
			console.error(
				'Recovery code verification failed:',
				error.code ?? 'no-code',
				'-',
				error.message
			);
			// … and surface token-scoped failures honestly instead of a blanket
			// "wrong code" (which hides rate limits and expiry from the user).
			// These messages reveal nothing about whether the account exists.
			const safe = /expired|invalid|used|consumed|rate limit|too many|exceeded/i.test(
				error.message
			);
			return fail(400, {
				error: safe ? error.message : 'Verification failed. Request a fresh code and try again.',
				email,
				sent: true
			});
		}
		if (!data.session) {
			console.error('Recovery code verified but no session established for', email);
			return fail(400, {
				error:
					'Verified, but no sign-in session was created. Please request a fresh code and try again.',
				email,
				sent: true
			});
		}
		event.cookies.set('pending_recovery', '1', { path: '/', maxAge: 60 * 60 });
		throw redirect(303, '/reset-password');
	}
};
