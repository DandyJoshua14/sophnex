import type { SupabaseClient } from '@supabase/supabase-js';

/** Normalize emails the same way Supabase Auth stores them. */
export function normalizeSignupEmail(email: unknown): string {
	return String(email ?? '')
		.trim()
		.toLowerCase();
}

/**
 * Backend duplicate check — call BEFORE attempting signup so re-registrations
 * get a clear message regardless of the project's email-enumeration setting
 * (which changes what signUp itself returns for existing emails).
 *
 * Fails open: returns false when the RPC itself errors (e.g. the migration
 * hasn't been applied yet). Account creation remains guarded by the
 * auth.users unique constraint, whose duplicate error is mapped separately.
 */
export async function emailAlreadyRegistered(
	client: SupabaseClient,
	email: string
): Promise<boolean> {
	const normalized = normalizeSignupEmail(email);
	if (!normalized) return false;

	const { data, error } = await client.rpc('auth_email_exists', { p_email: normalized });
	if (error) {
		console.error('auth_email_exists check failed:', error);
		return false;
	}
	return data === true;
}
