import type { SupabaseClient } from '@supabase/supabase-js';
import type { OrgRole } from '$lib/organisations/roles';

export interface VisibleTerminal {
	id: string;
	label: string | null;
	branch_id: string | null;
	status: string | null;
	kind: string | null;
}

export interface TerminalScope {
	orgId: string;
	role: OrgRole | null;
	userEmail: string;
	branchId?: string | null;
}

/**
 * Which branch ids a non-manager is confined to (their staff assignments).
 * Managers (owner/admin/member? no — owner/admin only) see everything:
 * returns null = no branch restriction. Member/viewer/staff get their
 * staff-record branches; unknown users get [] (nothing visible).
 */
export function scopeBranchIds(
	role: OrgRole | null,
	staffBranchIds: (string | null)[]
): string[] | null {
	if (role === 'owner' || role === 'admin') return null;
	return [...new Set(staffBranchIds.filter((b): b is string => !!b))];
}

function isManager(role: OrgRole | null): boolean {
	return role === 'owner' || role === 'admin';
}

/** Dedupe branch ids, dropping null/empty, preserving first-seen order. */
export function uniqueBranchIds(values: (string | null | undefined)[]): string[] {
	return [...new Set(values.filter((b): b is string => !!b))];
}

/**
 * Branches the user belongs to as staff (matched by email): their primary
 * staff.branch_id plus every junction assignment in staff_branches.
 */
export async function staffBranchIds(
	admin: SupabaseClient,
	orgId: string,
	userEmail: string
): Promise<string[]> {
	if (!userEmail) return [];
	const { data } = await admin
		.from('staff')
		.select('id, branch_id')
		.eq('org_id', orgId)
		.ilike('email', userEmail);
	const rows = (data ?? []) as { id?: string; branch_id?: string | null }[];
	const staffIds = rows.map((r) => r.id).filter((id): id is string => !!id);
	let junction: string[] = [];
	if (staffIds.length > 0) {
		const { data: links } = await admin
			.from('staff_branches')
			.select('branch_id')
			.in('staff_id', staffIds);
		junction = ((links ?? []) as { branch_id?: string | null }[]).map((r) => r.branch_id ?? '');
	}
	return uniqueBranchIds([...rows.map((r) => r.branch_id), ...junction]);
}

export interface TerminalRow extends VisibleTerminal {
	org_id?: string | null;
}

/**
 * Terminals the caller may see/use. Managers: every org terminal.
 * Everyone else: only terminals of their own shop(s). Optional branchId
 * narrows further (the shop picker in the payment form).
 */
export async function getVisibleTerminals(
	admin: SupabaseClient,
	scope: TerminalScope
): Promise<VisibleTerminal[]> {
	let q = admin
		.from('terminals')
		.select('id, label, branch_id, status, kind')
		.eq('org_id', scope.orgId)
		.eq('status', 'active')
		.order('label');

	if (!isManager(scope.role)) {
		const branches = await staffBranchIds(admin, scope.orgId, scope.userEmail);
		const allowed = scopeBranchIds(scope.role, branches);
		if (!allowed || allowed.length === 0) return [];
		q = q.in('branch_id', allowed);
	}

	if (scope.branchId) q = q.eq('branch_id', scope.branchId);

	const { data, error } = await q;
	if (error) throw error;
	return ((data ?? []) as VisibleTerminal[]).map((t) => ({
		id: t.id,
		label: t.label ?? 'Unnamed terminal',
		branch_id: t.branch_id ?? null,
		status: t.status ?? null,
		kind: t.kind ?? 'physical'
	}));
}
