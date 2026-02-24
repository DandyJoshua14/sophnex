import { createClient } from '$lib/supabase/server';
import { getStaff } from '$lib/db/staff';
import type { RequestEvent } from '@sveltejs/kit';

export async function load(event: RequestEvent) {
	const supabase = createClient(event);
	const url = event.url;
	const page = Math.max(1, parseInt(url.searchParams.get('page') ?? '1', 10));
	const limit = 20;
	const offset = (page - 1) * limit;
	const role = url.searchParams.get('role') ?? '';
	const status = url.searchParams.get('status') as 'active' | 'inactive' | null;
	const search = url.searchParams.get('q') ?? '';

	try {
		const { data: staff, total } = await getStaff(supabase, {
			limit,
			offset,
			role: role || undefined,
			status: status ?? undefined,
			search: search || undefined
		});
		return {
			staff,
			total,
			page,
			totalPages: Math.ceil(total / limit) || 1,
			role,
			status,
			search
		};
	} catch (e) {
		console.error(e);
		return { staff: [], total: 0, page: 1, totalPages: 1, role: '', status: null, search: '' };
	}
}
