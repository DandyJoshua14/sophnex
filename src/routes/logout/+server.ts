import { redirect } from '@sveltejs/kit';
import { createClient } from '$lib/supabase/server';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async (event) => {
	const supabase = createClient(event);
	await supabase.auth.signOut();
	throw redirect(303, '/login');
};
