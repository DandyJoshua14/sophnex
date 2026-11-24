import { redirect } from '@sveltejs/kit';
import type { RequestEvent } from '@sveltejs/kit';
import { createAdminClient } from '$lib/supabase/server';
import { getRoleForOrg, getUserMemberships, resolveActiveOrgId } from './orgs';
import type { OrgRole } from './roles';

/**
 * Shared loader guard for org-scoped dashboard pages.
 * Returns the admin client, the active org id and the caller's role.
 * Redirects to /login when signed out, and returns orgId null when the
 * user has no organisation yet (pages can then show the needs-org state).
 */
export async function requireOrgContext(event: RequestEvent): Promise<{
	admin: ReturnType<typeof createAdminClient>;
	user: NonNullable<RequestEvent['locals']['user']>;
	orgId: string | null;
	role: OrgRole | null;
}> {
	const user = event.locals.user;
	if (!user) throw redirect(303, '/login');
	const admin = createAdminClient();
	const memberships = await getUserMemberships(admin, user.id);
	const orgId = resolveActiveOrgId(event.cookies.get('active_org'), memberships as never);
	const role = getRoleForOrg(memberships as never, orgId);
	if (orgId && orgId !== event.cookies.get('active_org')) {
		event.cookies.set('active_org', orgId, { path: '/', maxAge: 60 * 60 * 24 * 365 });
	}
	return { admin, user, orgId, role };
}
