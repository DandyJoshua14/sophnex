import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { createAdminClient, createClient } from '$lib/supabase/server';
import { getUserMemberships, resolveActiveOrgId } from '$lib/organisations/orgs';
import { checkQuota } from '$lib/brandkit/quota';

/** Today's free token pool for the active org (used by the Brand Kit UI). */
export const GET: RequestHandler = async (event) => {
	const supabase = createClient(event);
	const {
		data: { user }
	} = await supabase.auth.getUser();
	if (!user) return json({ error: 'Sign in to view quota.' }, { status: 401 });

	const admin = createAdminClient();
	const memberships = await getUserMemberships(admin, user.id);
	const activeOrgId = resolveActiveOrgId(event.cookies.get('active_org'), memberships as never);
	if (!activeOrgId) return json({ error: 'No active organisation.' }, { status: 403 });

	return json(await checkQuota(admin, activeOrgId));
};
