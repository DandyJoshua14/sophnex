import { redirect } from '@sveltejs/kit';
import type { RequestEvent } from './$types';
import { createAdminClient } from '$lib/supabase/server';
import { getUserMemberships, resolveActiveOrgId } from '$lib/organisations/orgs';

export async function load(event: RequestEvent) {
	const user = event.locals.user;
	if (!user) throw redirect(303, '/login');
	const admin = createAdminClient();
	const memberships = await getUserMemberships(admin, user.id);
	const activeOrgId = resolveActiveOrgId(event.cookies.get('active_org'), memberships as never);

	const { data: projects } = activeOrgId
		? await admin
				.from('brandkit_projects')
				.select('id, name, brief, status, is_published, published_at, created_at')
				.eq('org_id', activeOrgId)
				.order('created_at', { ascending: false })
				.limit(20)
		: { data: [] };

	return { projects: projects ?? [], activeOrgId };
}
