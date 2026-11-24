import type { SupabaseClient } from '@supabase/supabase-js';
import type { OrgRole } from './roles';

export interface Membership {
	org_id: string;
	role: OrgRole;
	organisations: { id: string; name: string; slug: string; logo_url: string | null } | null;
}

export async function getUserMemberships(supabase: SupabaseClient, userId: string): Promise<Membership[]> {
	const { data, error } = await supabase
		.from('organisation_members')
		.select('org_id, role, organisations(id, name, slug, logo_url)')
		.eq('user_id', userId);
	if (error) throw error;
	return (data ?? []) as unknown as Membership[];
}

export function resolveActiveOrgId(
	cookieOrgId: string | null | undefined,
	memberships: Membership[]
): string | null {
	if (!memberships.length) return null;
	if (cookieOrgId && memberships.some((m) => m.org_id === cookieOrgId)) return cookieOrgId;
	return memberships[0].org_id;
}

export function getRoleForOrg(memberships: Membership[], orgId: string | null): OrgRole | null {
	if (!orgId) return null;
	return (memberships.find((m) => m.org_id === orgId)?.role as OrgRole) ?? null;
}
