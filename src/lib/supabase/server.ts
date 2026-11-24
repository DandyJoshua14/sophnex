import { createServerClient } from '@supabase/ssr';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import type { RequestEvent } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';

const supabaseUrl =
	import.meta.env.VITE_SUPABASE_URL ?? import.meta.env.SUPABASE_URL ?? '';
const supabaseAnonKey =
	import.meta.env.VITE_SUPABASE_ANON_KEY ??
	import.meta.env.VITE_SUPABASE_PUBLISHABLE_API_KEY ??
	import.meta.env.SUPABASE_ANON_KEY ??
	import.meta.env.SUPABASE_PUBLISHABLE_API_KEY ??
	'';

/** Server-only admin client (bypasses RLS). Use for webhooks, public register, uploads.
 * Prefers the new Secret API key (sb_secret_*) — legacy service_role keys still
 * work as a fallback but Supabase is deprecating them. */
export function createAdminClient() {
	const secretKey =
		env.SUPABASE_SECRET_KEY ??
		import.meta.env.SUPABASE_SECRET_KEY ??
		env.SUPABASE_SERVICE_ROLE_KEY ??
		import.meta.env.SUPABASE_SERVICE_ROLE_KEY ??
		'';
	if (!secretKey) {
		throw new Error('SUPABASE_SECRET_KEY (or legacy SUPABASE_SERVICE_ROLE_KEY) is required for admin operations');
	}
	return createSupabaseClient(supabaseUrl, secretKey);
}

export function createClient(event: RequestEvent) {
	return createServerClient(supabaseUrl, supabaseAnonKey, {
		cookies: {
			getAll: () => event.cookies.getAll(),
			setAll: (cookiesToSet) => {
				for (const { name, value, options } of cookiesToSet) {
					event.cookies.set(name, value, options as Parameters<RequestEvent['cookies']['set']>[2]);
				}
			}
		}
	});
}
