export type OrgRole = 'owner' | 'admin' | 'member' | 'viewer';

export const ORG_ROLES: OrgRole[] = ['owner', 'admin', 'member', 'viewer'];

export const ROLE_RANK: Record<OrgRole, number> = {
	owner: 4,
	admin: 3,
	member: 2,
	viewer: 1
};

export function canManageMembers(role: OrgRole | string | null): boolean {
	return role === 'owner' || role === 'admin';
}

export function canWrite(role: OrgRole | string | null): boolean {
	return role === 'owner' || role === 'admin' || role === 'member';
}

export function canManageOrg(role: OrgRole | string | null): boolean {
	return role === 'owner' || role === 'admin';
}

export function isOwner(role: OrgRole | string | null): boolean {
	return role === 'owner';
}
