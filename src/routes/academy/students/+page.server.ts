import { createClient } from '$lib/supabase/server';
import { getStudents } from '$lib/academy/db';
import { getCourses } from '$lib/academy/db';
import type { RequestEvent } from '@sveltejs/kit';

const PAGE_SIZE = 20;

export async function load(event: RequestEvent) {
	const supabase = createClient(event);
	const url = event.url;
	const page = Math.max(1, parseInt(url.searchParams.get('page') ?? '1', 10));
	const search = url.searchParams.get('search')?.trim() ?? '';
	const courseId = url.searchParams.get('course') ?? '';
	const status = url.searchParams.get('status') ?? '';
	const archived = url.searchParams.get('archived') === '1';

	const { data: students, total } = await getStudents(supabase, {
		search: search || undefined,
		courseId: courseId || undefined,
		status: status || undefined,
		archived: archived ? undefined : false,
		limit: PAGE_SIZE,
		offset: (page - 1) * PAGE_SIZE
	});
	const courses = await getCourses(supabase, { activeOnly: false });
	return {
		students,
		total,
		page,
		pageSize: PAGE_SIZE,
		courses,
		search,
		courseId,
		status,
		archived
	};
}
