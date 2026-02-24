import { createClient } from '$lib/supabase/server';
import { getStaffById } from '$lib/db/staff';
import type { RequestEvent } from '@sveltejs/kit';

export async function load(event: RequestEvent) {
	const id = event.params.id;
	if (!id) return { staff: null, notFound: true };
	const supabase = createClient(event);
	const staff = await getStaffById(supabase, id).catch(() => null);
	return { staff, notFound: !staff };
}
