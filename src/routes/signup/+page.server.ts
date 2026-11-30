import { fail, redirect } from '@sveltejs/kit';
import type { Actions, RequestEvent } from './$types';
import { createClient } from '$lib/supabase/server';
import { emailAlreadyRegistered, normalizeSignupEmail } from '$lib/auth/signup';
import { friendlyError } from '$lib/ui/friendly-error';

export async function load(event: RequestEvent) {
	if (event.locals.user) throw redirect(303, '/dashboard');
	return {};
}

export const actions: Actions = {
	// Regular email+password signup. Supabase sends the verification email;
	// no organisation is created here — verified users create one from the dashboard.
	signup: async (event) => {
		const formData = await event.request.formData();
		const full_name = String(formData.get('full_name') ?? '').trim();
		const email = normalizeSignupEmail(formData.get('email'));
		const password = String(formData.get('password') ?? '');

		if (!full_name || !email || !password) {
			return fail(400, { error: 'Full name, email and password are required.' });
		}
		if (password.length < 8) {
			return fail(400, { error: 'Password must be at least 8 characters.' });
		}

		const supabase = createClient(event);

		// Explicit backend duplicate check BEFORE creating anything, so a
		// repeated signup gets a clear message regardless of the project's
		// email-enumeration protection setting (which changes what signUp
		// itself returns for existing emails). The auth.users unique
		// constraint remains the final guard against simultaneous signups.
		if (await emailAlreadyRegistered(supabase, email)) {
			return fail(400, {
				error: 'An account with this email already exists. Try signing in instead.'
			});
		}

		const { data, error } = await supabase.auth.signUp({
			email,
			password,
			options: {
				data: { full_name },
				emailRedirectTo: `${event.url.origin}/auth/confirm`
			}
		});
		if (error) {
			const alreadyExists = /already (exists|registered|been registered)/i.test(error.message);
			return fail(alreadyExists ? 400 : 500, {
				error: alreadyExists
					? 'An account with this email already exists. Try signing in instead.'
					: friendlyError(error)
			});
		}

		// If Supabase returned a session, email confirmation is disabled on the
		// project and the user is already verified — skip the inbox step.
		if (data.session) {
			throw redirect(303, '/dashboard');
		}

		return { emailed: true as const, email };
	},

	resend: async (event) => {
		const formData = await event.request.formData();
		const email = String(formData.get('email') ?? '')
			.trim()
			.toLowerCase();
		if (!email) return fail(400, { error: 'Email is required.' });

		const supabase = createClient(event);
		const { error } = await supabase.auth.resend({
			type: 'signup',
			email,
			options: { emailRedirectTo: `${event.url.origin}/auth/confirm` }
		});
		if (error) return fail(400, { error: friendlyError(error), email });
		return { emailed: true as const, email, resent: true as const };
	}
};
