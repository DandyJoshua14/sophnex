import { createClient } from '$lib/supabase/server';
import { getCourses } from '$lib/academy/db';
import type { RequestEvent } from '@sveltejs/kit';

export async function load(event: RequestEvent) {
	const supabase = createClient(event);
	const courses = await getCourses(supabase, { activeOnly: false });
	return { courses };
}
