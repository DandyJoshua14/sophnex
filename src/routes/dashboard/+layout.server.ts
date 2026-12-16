import { redirect } from '@sveltejs/kit';
import type { RequestEvent } from './$types';
import { createAdminClient } from '$lib/supabase/server';
import { getRoleForOrg, getUserMemberships, resolveActiveOrgId } from '$lib/organisations/orgs';
export async function load(event: RequestEvent) {
	const user = event.locals.user;
	if (!user) throw redirect(303, '/login');

	const admin = createAdminClient();
	// Memberships and tour state are independent — load them concurrently so
	// every dashboard navigation pays one round-trip of latency, not two.
	type Memberships = Array<{
		org_id: string;
		role: string;
		organisations: { id: string; name: string; slug: string; logo_url: string | null } | null;
	}>;
	const [memberships, tourState] = await Promise.all([
		getUserMemberships(admin, user.id).catch((e): Memberships => {
			console.error('Failed to load memberships:', e);
			return [];
		}),
		(async (): Promise<Record<string, string>> => {
			try {
				const { data: profile } = await admin
					.from('profiles')
					.select('tour_state')
					.eq('user_id', user.id)
					.maybeSingle();
				return (profile as { tour_state?: Record<string, string> } | null)?.tour_state ?? {};
			} catch (e) {
				console.error('Failed to load tour state:', e);
				return {};
			}
		})()
	]);

	if (!memberships.length) {
		return {
			user: {
				email: user.email ?? '',
				name: (user.user_metadata?.full_name as string) ?? user.email ?? 'User',
				tourState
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
			name: (user.user_metadata?.full_name as string) ?? user.email ?? 'User',
			tourState
		},
		memberships,
		activeOrg,
		orgRole: role,
		needsOrg: false as const,
		emailVerified: !!user.email_confirmed_at
	};
}
