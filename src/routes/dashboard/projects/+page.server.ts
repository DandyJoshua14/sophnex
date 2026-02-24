import { createClient } from '$lib/supabase/server';
import { getProjects } from '$lib/db/projects';
import type { RequestEvent } from '@sveltejs/kit';

export async function load(event: RequestEvent) {
	const supabase = createClient(event);
	const url = event.url;
	const page = Math.max(1, parseInt(url.searchParams.get('page') ?? '1', 10));
	const limit = 20;
	const offset = (page - 1) * limit;
	const status = url.searchParams.get('status') as 'planning' | 'ongoing' | 'completed' | 'on-hold' | null;

	try {
		const { data: projects, total } = await getProjects(supabase, {
			limit,
			offset,
			status: status ?? undefined
		});
		return {
			projects,
			total,
			page,
			totalPages: Math.ceil(total / limit) || 1,
			status
		};
	} catch (e) {
		console.error(e);
		return { projects: [], total: 0, page: 1, totalPages: 1, status: null };
	}
}
