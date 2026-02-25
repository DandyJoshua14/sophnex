import { createServerClient } from '@supabase/ssr';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import type { RequestEvent } from '@sveltejs/kit';

const supabaseUrl =
	typeof import.meta.env !== 'undefined'
		? (import.meta.env.SUPABASE_URL ?? import.meta.env.VITE_SUPABASE_URL ?? '')
		: '';
const supabaseAnonKey =
	typeof import.meta.env !== 'undefined'
		? (import.meta.env.SUPABASE_ANON_KEY ??
			import.meta.env.SUPABASE_PUBLISHABLE_API_KEY ??
			import.meta.env.VITE_SUPABASE_ANON_KEY ??
			'')
		: '';
const serviceRoleKey =
	typeof import.meta.env !== 'undefined'
		? (import.meta.env.SUPABASE_SERVICE_ROLE_KEY ?? '')
		: '';

/** Server-only admin client (bypasses RLS). Use for webhooks, public register, uploads. */
export function createAdminClient() {
	if (!serviceRoleKey) throw new Error('SUPABASE_SERVICE_ROLE_KEY is required for admin operations');
	return createSupabaseClient(supabaseUrl, serviceRoleKey);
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
