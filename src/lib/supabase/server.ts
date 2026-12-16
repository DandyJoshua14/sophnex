import { createServerClient } from '@supabase/ssr';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import type { RequestEvent } from '@sveltejs/kit';
import { env } from '$env/dynamic/private';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL ?? import.meta.env.SUPABASE_URL ?? '';
const supabaseAnonKey =
	import.meta.env.VITE_SUPABASE_ANON_KEY ??
	import.meta.env.VITE_SUPABASE_PUBLISHABLE_API_KEY ??
	import.meta.env.SUPABASE_ANON_KEY ??
	import.meta.env.SUPABASE_PUBLISHABLE_API_KEY ??
	'';

/**
 * Bound every server-side Supabase call. Without a timeout, a stalled
 * REST/Auth connection hangs the request indefinitely ("page loads
 * forever") — seen on auth resets and dashboard loads alike. 20s is
 * generous for these small queries; long streaming (Brand Kit generation)
 * uses raw fetch and is unaffected.
 */
const fetchWithTimeout: typeof fetch = (input, init) => {
	if (init?.signal) return fetch(input, init);
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), 20_000);
	return fetch(input, { ...init, signal: controller.signal }).finally(() => clearTimeout(timer));
};
const globalOpts = { fetch: fetchWithTimeout };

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
		throw new Error(
			'SUPABASE_SECRET_KEY (or legacy SUPABASE_SERVICE_ROLE_KEY) is required for admin operations'
		);
	}
	return createSupabaseClient(supabaseUrl, secretKey, { global: globalOpts });
}

export function createClient(event: RequestEvent) {
	return createServerClient(supabaseUrl, supabaseAnonKey, {
		global: globalOpts,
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
