import { createServerClient } from '@supabase/ssr';
import type { RequestEvent } from '@sveltejs/kit';

export function createClient(event: RequestEvent) {
	const supabaseUrl =
		import.meta.env.SUPABASE_URL ??
		import.meta.env.VITE_SUPABASE_URL ??
		'';
	const supabaseAnonKey =
		import.meta.env.SUPABASE_ANON_KEY ??
		import.meta.env.SUPABASE_PUBLISHABLE_API_KEY ??
		import.meta.env.VITE_SUPABASE_ANON_KEY ??
		'';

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
