import { createClient } from '$lib/supabase/server';
import { getStaffById } from '$lib/db/staff';
import { getProjectsByStaffId } from '$lib/db/projectStaff';
import type { RequestEvent } from '@sveltejs/kit';

export async function load(event: RequestEvent) {
	const id = event.params.id;
	if (!id) return { staff: null, staffProjects: [], notFound: true };
	const supabase = createClient(event);
	const [staff, staffProjects] = await Promise.all([
		getStaffById(supabase, id).catch(() => null),
		getProjectsByStaffId(supabase, id).catch(() => [])
	]);
	return { staff, staffProjects: staffProjects ?? [], notFound: !staff };
}
