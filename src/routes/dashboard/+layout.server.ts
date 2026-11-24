import { redirect } from '@sveltejs/kit';
import type { RequestEvent } from './$types';
import { createAdminClient } from '$lib/supabase/server';
import { getRoleForOrg, getUserMemberships, resolveActiveOrgId } from '$lib/organisations/orgs';
export async function load(event: RequestEvent) {
	const user = event.locals.user;
	if (!user) throw redirect(303, '/login');

	const admin = createAdminClient();
	let memberships: Array<{
		org_id: string;
		role: string;
		organisations: { id: string; name: string; slug: string; logo_url: string | null } | null;
	}> = [];
	try {
		memberships = await getUserMemberships(admin, user.id);
	} catch (e) {
		console.error('Failed to load memberships:', e);
	}

	if (!memberships.length) {
		return {
			user: {
				email: user.email ?? '',
				name: (user.user_metadata?.full_name as string) ?? user.email ?? 'User'
			},
			memberships: [],
			activeOrg: null,
			orgRole: null,
			needsOrg: true as const,
			emailVerified: !!user.email_confirmed_at
		};
	}

	const activeOrgId = resolveActiveOrgId(event.cookies.get('active_org'), memberships as never);
	if (activeOrgId && activeOrgId !== event.cookies.get('active_org')) {
		event.cookies.set('active_org', activeOrgId, { path: '/', maxAge: 60 * 60 * 24 * 365 });
	}
	const role = getRoleForOrg(memberships as never, activeOrgId);
	event.locals.activeOrgId = activeOrgId;
	event.locals.orgRole = role;
	const activeOrg = memberships.find((m) => m.org_id === activeOrgId)?.organisations ?? null;

	return {
		user: {
			email: user.email ?? '',
			name: (user.user_metadata?.full_name as string) ?? user.email ?? 'User'
		},
		memberships,
		activeOrg,
		orgRole: role,
		needsOrg: false as const,
		emailVerified: !!user.email_confirmed_at
	};
}
